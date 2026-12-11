import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

function updateEvent(id: string, body: object, authorization = bearerFor('ADMIN')) {
  return request(app).put(`/api/events/${id}`).set('Authorization', authorization).send(body);
}

describe('PUT /api/events/:id', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets an admin update fields and answers 200 with the saved event', async () => {
    const event = await insertEvent({ eventCode: 'ROCK-1', seatsAvailable: 40 });

    const response = await updateEvent(event.id, { name: 'Renamed', ticketPrice: 650.5 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: event.id, name: 'Renamed', ticketPrice: 650.5, seatsAvailable: 40 });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.name).toBe('Renamed');
  });

  it('accepts the event keeping its own code', async () => {
    const event = await insertEvent({ eventCode: 'ROCK-1' });

    const response = await updateEvent(event.id, { eventCode: 'rock-1', name: 'Renamed' });

    expect(response.status).toBe(200);
    expect(response.body.eventCode).toBe('ROCK-1');
  });

  it("answers 409 DUPLICATE_EVENT_CODE for another event's code and changes nothing", async () => {
    const event = await insertEvent({ eventCode: 'ROCK-1', name: 'Original' });
    await insertEvent({ eventCode: 'JAZZ-1' });

    const response = await updateEvent(event.id, { eventCode: 'jazz-1', name: 'Should not be saved' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.name).toBe('Original');
  });

  it('answers 400 when the body contains seatsAvailable and points to add-seats', async () => {
    const event = await insertEvent({ seatsAvailable: 40 });

    const response = await updateEvent(event.id, { seatsAvailable: 500 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('add-seats');
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(40);
  });

  it.each([
    ['a negative price', { ticketPrice: -1 }],
    ['an unknown category', { category: 'PARTY' }],
    ['an invalid date', { dateTime: 'next friday' }],
    ['a date in the past', { dateTime: '2020-01-01T10:00:00.000Z' }],
    ['an empty body', {}],
  ])('answers 400 VALIDATION_ERROR for %s', async (_description, body) => {
    const event = await insertEvent();

    const response = await updateEvent(event.id, body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 404 NOT_FOUND for an event that does not exist', async () => {
    const response = await updateEvent('00000000-0000-4000-8000-000000000000', { name: 'Ghost' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers 403 for a regular user and changes nothing', async () => {
    const event = await insertEvent({ name: 'Original' });

    const response = await updateEvent(event.id, { name: 'Hacked' }, bearerFor('USER'));

    expect(response.status).toBe(403);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.name).toBe('Original');
  });

  it('answers 401 without a token', async () => {
    const event = await insertEvent();

    const response = await request(app).put(`/api/events/${event.id}`).send({ name: 'Anonymous' });

    expect(response.status).toBe(401);
  });
});
