import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();

async function userWithToken() {
  const user = await insertUser();
  return { user, authorization: bearerFor('USER', user.id) };
}

function bookTickets(eventId: string, body: object, authorization: string) {
  return request(app).post(`/api/events/${eventId}/book`).set('Authorization', authorization).send(body);
}

async function seatsLeft(eventId: string): Promise<number> {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  return event.seatsAvailable;
}

describe('POST /api/events/:id/book', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('books the tickets, answers 201 and stores the booking with its price snapshot', async () => {
    const { user, authorization } = await userWithToken();
    const event = await insertEvent({ ticketPrice: '33.33', seatsAvailable: 10 });

    const response = await bookTickets(event.id, { tickets: 3 }, authorization);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 33.33,
      totalPrice: 99.99,
      status: 'CONFIRMED',
    });
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.id } });
    expect(stored.totalPrice.toString()).toBe('99.99');
    expect(stored.bookedAt).toBeInstanceOf(Date);
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('keeps the booked total when the ticket price changes afterwards', async () => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ ticketPrice: '100.00', seatsAvailable: 10 });
    const booked = await bookTickets(event.id, { tickets: 2 }, authorization);

    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', bearerFor('ADMIN'))
      .send({ ticketPrice: 999 });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } });
    expect(stored.unitPrice.toString()).toBe('100');
    expect(stored.totalPrice.toString()).toBe('200');
  });

  it('sells the event out when the tickets equal the seats left', async () => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ seatsAvailable: 3 });

    const response = await bookTickets(event.id, { tickets: 3 }, authorization);

    expect(response.status).toBe(201);
    expect(await seatsLeft(event.id)).toBe(0);
  });

  it('answers 401 without a token', async () => {
    const event = await insertEvent();

    const response = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(response.status).toBe(401);
  });

  it.each([
    ['zero tickets', { tickets: 0 }, 'INVALID_TICKET_COUNT'],
    ['negative tickets', { tickets: -2 }, 'INVALID_TICKET_COUNT'],
    ['a fractional ticket count', { tickets: 1.5 }, 'INVALID_TICKET_COUNT'],
    ['tickets sent as text', { tickets: '2' }, 'VALIDATION_ERROR'],
    ['a missing ticket count', {}, 'VALIDATION_ERROR'],
  ])('answers 400 %s and leaves the seats alone', async (_description, body, code) => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await bookTickets(event.id, body, authorization);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe(code);
    expect(await seatsLeft(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('answers 400 TICKETS_EXCEED_AVAILABLE when asking for more than the seats left', async () => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ seatsAvailable: 3 });

    const response = await bookTickets(event.id, { tickets: 4 }, authorization);

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      code: 'TICKETS_EXCEED_AVAILABLE',
      message: 'Only 3 seats are available',
    });
    expect(await seatsLeft(event.id)).toBe(3);
  });

  it('answers 400 for a sold-out event', async () => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ seatsAvailable: 0 });

    const response = await bookTickets(event.id, { tickets: 1 }, authorization);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('TICKETS_EXCEED_AVAILABLE');
  });

  it('answers 400 EVENT_ALREADY_STARTED for an event in the past', async () => {
    const { authorization } = await userWithToken();
    const event = await insertEvent({ dateTime: new Date('2020-01-01T18:00:00Z'), seatsAvailable: 10 });

    const response = await bookTickets(event.id, { tickets: 1 }, authorization);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('answers 404 NOT_FOUND for an event that does not exist', async () => {
    const { authorization } = await userWithToken();

    const response = await bookTickets('00000000-0000-4000-8000-000000000000', { tickets: 1 }, authorization);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('never oversells when many people book at the same moment', async () => {
    const event = await insertEvent({ seatsAvailable: 5 });
    const buyers = await Promise.all(Array.from({ length: 12 }, userWithToken));

    const responses = await Promise.all(
      buyers.map(({ authorization }) => bookTickets(event.id, { tickets: 2 }, authorization)),
    );

    const succeeded = responses.filter((response) => response.status === 201);
    const rejected = responses.filter((response) => response.status === 400);
    expect(succeeded).toHaveLength(2);
    expect(rejected).toHaveLength(10);
    expect(await seatsLeft(event.id)).toBe(1);
    const bookedTickets = await prisma.booking.aggregate({ _sum: { tickets: true } });
    expect(bookedTickets._sum.tickets).toBe(4);
  });
});
