import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';

const app = buildTestApp();

const validEvent = {
  eventCode: 'rock-2099',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 100,
};

function createEvent(body: object, authorization = bearerFor('ADMIN')) {
  return request(app).post('/api/events').set('Authorization', authorization).send(body);
}

describe('POST /api/events', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets an admin create an event and answers 201 with every field', async () => {
    const response = await createEvent(validEvent);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      ...validEvent,
      eventCode: 'ROCK-2099',
    });
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).post('/api/events').send(validEvent);

    expect(response.status).toBe(401);
  });

  it('answers 403 for a regular user and creates nothing', async () => {
    const response = await createEvent(validEvent, bearerFor('USER'));

    expect(response.status).toBe(403);
    expect(await prisma.event.count()).toBe(0);
  });

  it.each([
    ['a negative price', { ticketPrice: -1 }],
    ['a price with more than 2 decimals', { ticketPrice: 10.123 }],
    ['non-integer seats', { seatsAvailable: 1.5 }],
    ['negative seats', { seatsAvailable: -5 }],
    ['an unknown category', { category: 'PARTY' }],
    ['an invalid date', { dateTime: 'next friday' }],
    ['a missing name', { name: undefined }],
    ['an empty event code', { eventCode: '  ' }],
  ])('answers 400 VALIDATION_ERROR for %s', async (_description, override) => {
    const response = await createEvent({ ...validEvent, ...override });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 400 for a date in the past', async () => {
    const response = await createEvent({ ...validEvent, dateTime: '2020-01-01T10:00:00.000Z' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['the same event code', 'rock-2099'],
    ['the same event code in a different letter case', 'ROCK-2099'],
  ])('answers 409 DUPLICATE_EVENT_CODE for %s', async (_description, eventCode) => {
    await createEvent(validEvent);

    const response = await createEvent({ ...validEvent, eventCode });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_EVENT_CODE');
  });
});
