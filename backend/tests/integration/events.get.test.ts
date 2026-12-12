import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

describe('GET /api/events/:id', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 401 without a token', async () => {
    const event = await insertEvent();

    const response = await request(app).get(`/api/events/${event.id}`);

    expect(response.status).toBe(401);
  });

  it('returns the event with every field, the price as a number', async () => {
    const event = await insertEvent({ eventCode: 'ROCK-1', ticketPrice: '499.50' });

    const response = await request(app).get(`/api/events/${event.id}`).set('Authorization', bearerFor('USER'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: event.id,
      eventCode: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: '2099-09-01T18:00:00.000Z',
      ticketPrice: 499.5,
      seatsAvailable: 100,
    });
  });

  it('still returns an event that has already started, so its page can say so', async () => {
    const event = await insertEvent({ dateTime: new Date('2020-01-01T18:00:00Z') });

    const response = await request(app).get(`/api/events/${event.id}`).set('Authorization', bearerFor('USER'));

    expect(response.status).toBe(200);
  });

  it('answers 404 with the standard error body for an unknown id', async () => {
    const response = await request(app).get('/api/events/does-not-exist').set('Authorization', bearerFor('USER'));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  });

  it('does not shadow the search route', async () => {
    const response = await request(app).get('/api/events/search').set('Authorization', bearerFor('USER'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
