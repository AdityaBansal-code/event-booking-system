import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

function getSummary(authorization = bearerFor('ADMIN')) {
  return request(app).get('/api/events/summary').set('Authorization', authorization);
}

describe('GET /api/events/summary', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).get('/api/events/summary');

    expect(response.status).toBe(401);
  });

  it('answers 403 to a regular user', async () => {
    const response = await getSummary(bearerFor('USER'));

    expect(response.status).toBe(403);
  });

  it('is not mistaken for an event id', async () => {
    const response = await getSummary();

    expect(response.status).toBe(200);
  });

  it('reports zeros when there are no upcoming events', async () => {
    const response = await getSummary();

    expect(response.body).toEqual({ upcomingEvents: 0, seatsAvailable: 0, almostFull: 0, soldOut: 0 });
  });

  it('counts upcoming events and adds up their seats', async () => {
    await insertEvent({ seatsAvailable: 100 });
    await insertEvent({ seatsAvailable: 50 });

    const response = await getSummary();

    expect(response.body).toMatchObject({ upcomingEvents: 2, seatsAvailable: 150 });
  });

  it('counts sold-out events, and events with 10 seats or fewer as almost full', async () => {
    await insertEvent({ seatsAvailable: 0 });
    await insertEvent({ seatsAvailable: 1 });
    await insertEvent({ seatsAvailable: 10 });
    await insertEvent({ seatsAvailable: 11 });

    const response = await getSummary();

    expect(response.body).toEqual({ upcomingEvents: 4, seatsAvailable: 22, almostFull: 2, soldOut: 1 });
  });

  it('ignores events that have already started', async () => {
    await insertEvent({ seatsAvailable: 0, dateTime: new Date('2020-01-01T18:00:00Z') });
    await insertEvent({ seatsAvailable: 5, dateTime: new Date('2020-01-01T18:00:00Z') });
    await insertEvent({ seatsAvailable: 40 });

    const response = await getSummary();

    expect(response.body).toEqual({ upcomingEvents: 1, seatsAvailable: 40, almostFull: 0, soldOut: 0 });
  });
});
