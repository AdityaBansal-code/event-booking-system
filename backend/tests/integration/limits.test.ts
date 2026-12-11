import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();
const admin = bearerFor('ADMIN');

const validEvent = {
  eventCode: 'LIMIT-1',
  name: 'Limits',
  venue: 'Arena',
  category: 'OTHER',
  dateTime: '2099-01-01T10:00:00.000Z',
  ticketPrice: 10,
  seatsAvailable: 10,
};

function createEvent(overrides: object) {
  return request(app).post('/api/events').set('Authorization', admin).send({ ...validEvent, ...overrides });
}

describe('values larger than the database can store are rejected with 400, never a 500', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('accepts the largest seat count and the largest price when creating an event', async () => {
    const response = await createEvent({ seatsAvailable: 2_147_483_647, ticketPrice: 99_999_999.99 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ seatsAvailable: 2_147_483_647, ticketPrice: 99_999_999.99 });
  });

  it.each([
    ['one seat over the largest seat count', { seatsAvailable: 2_147_483_648 }],
    ['three billion seats', { seatsAvailable: 3_000_000_000 }],
    ['a price over 99,999,999.99', { ticketPrice: 100_000_000 }],
    ['a price of a billion', { ticketPrice: 1_000_000_000 }],
  ])('answers 400 VALIDATION_ERROR when creating an event with %s', async (_description, override) => {
    const response = await createEvent(override);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.event.count()).toBe(0);
  });

  it('answers 400 VALIDATION_ERROR when updating an event to a price over the limit', async () => {
    const event = await insertEvent();

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin)
      .send({ ticketPrice: 100_000_000 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 400 SEAT_LIMIT_EXCEEDED when add-seats would push the event past the largest seat count', async () => {
    const event = await insertEvent({ seatsAvailable: 2_147_483_000 });

    const tooMany = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', admin)
      .send({ seats: 648 });
    const exactlyEnough = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', admin)
      .send({ seats: 647 });

    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('SEAT_LIMIT_EXCEEDED');
    expect(exactlyEnough.status).toBe(200);
    expect(exactlyEnough.body.seatsAvailable).toBe(2_147_483_647);
  });

  it('answers 400 SEAT_LIMIT_EXCEEDED for a single add-seats of three billion', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', admin)
      .send({ seats: 3_000_000_000 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SEAT_LIMIT_EXCEEDED');
  });

  it('answers 400 BOOKING_TOTAL_TOO_LARGE when the booking total would not fit, and books nothing', async () => {
    const user = await insertUser();
    const event = await insertEvent({ ticketPrice: '99999999.00', seatsAvailable: 10 });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', bearerFor('USER', user.id))
      .send({ tickets: 5 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BOOKING_TOTAL_TOO_LARGE');
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });
});
