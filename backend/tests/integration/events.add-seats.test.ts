import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();

function addSeats(eventId: string, body: object, authorization = bearerFor('ADMIN')) {
  return request(app).post(`/api/events/${eventId}/add-seats`).set('Authorization', authorization).send(body);
}

async function seatsLeft(eventId: string): Promise<number> {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  return event.seatsAvailable;
}

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('adds the seats and answers 200 with the updated event', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(event.id, { seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: event.id, seatsAvailable: 60 });
    expect(await seatsLeft(event.id)).toBe(60);
  });

  it('lets people book a sold-out event again', async () => {
    const event = await insertEvent({ seatsAvailable: 0 });
    const user = await insertUser();
    await addSeats(event.id, { seats: 3 });

    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', bearerFor('USER', user.id))
      .send({ tickets: 3 });

    expect(booking.status).toBe(201);
  });

  it.each([
    ['zero seats', { seats: 0 }, 'INVALID_SEAT_COUNT'],
    ['negative seats', { seats: -5 }, 'INVALID_SEAT_COUNT'],
    ['a fractional seat count', { seats: 2.5 }, 'INVALID_SEAT_COUNT'],
    ['seats sent as text', { seats: '5' }, 'VALIDATION_ERROR'],
    ['a missing seat count', {}, 'VALIDATION_ERROR'],
  ])('answers 400 for %s and leaves the seats alone', async (_description, body, code) => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(event.id, body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe(code);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('answers 404 NOT_FOUND for an event that does not exist', async () => {
    const response = await addSeats('00000000-0000-4000-8000-000000000000', { seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers 403 for a regular user and leaves the seats alone', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(event.id, { seats: 5 }, bearerFor('USER'));

    expect(response.status).toBe(403);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('answers 401 without a token', async () => {
    const event = await insertEvent();

    const response = await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 5 });

    expect(response.status).toBe(401);
  });

  it('adds up correctly when several admins add seats at the same moment', async () => {
    const event = await insertEvent({ seatsAvailable: 0 });

    await Promise.all(Array.from({ length: 8 }, () => addSeats(event.id, { seats: 5 })));

    expect(await seatsLeft(event.id)).toBe(40);
  });
});
