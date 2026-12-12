import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

function getEvents(path: string) {
  return request(app).get(path).set('Authorization', bearerFor('USER'));
}

function namesIn(response: request.Response): string[] {
  return response.body.map((event: { name: string }) => event.name);
}

/** Events named "Event 01" ... in date order, one day apart, all upcoming. */
async function insertEvents(count: number, overrides: Parameters<typeof insertEvent>[0] = {}) {
  for (let index = 1; index <= count; index += 1) {
    await insertEvent({
      name: `Event ${String(index).padStart(2, '0')}`,
      dateTime: new Date(Date.UTC(2099, 0, index, 18)),
      ...overrides,
    });
  }
}

describe.each(['/api/events', '/api/events/search'])('pagination of GET %s', (path) => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 20 events per page by default and the total in X-Total-Count', async () => {
    await insertEvents(25);

    const response = await getEvents(path);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(20);
    expect(response.headers['x-total-count']).toBe('25');
  });

  it('returns the requested page, soonest first', async () => {
    await insertEvents(5);

    const response = await getEvents(`${path}?page=2&pageSize=2`);

    expect(namesIn(response)).toEqual(['Event 03', 'Event 04']);
    expect(response.headers['x-total-count']).toBe('5');
  });

  it('returns the remainder on the last page', async () => {
    await insertEvents(5);

    const response = await getEvents(`${path}?page=3&pageSize=2`);

    expect(namesIn(response)).toEqual(['Event 05']);
  });

  it('answers an empty page, with the total, when the page is past the end', async () => {
    await insertEvents(3);

    const response = await getEvents(`${path}?page=9&pageSize=2`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(response.headers['x-total-count']).toBe('3');
  });

  it('keeps events with the same start time in a stable order across pages', async () => {
    const sameMoment = new Date('2099-05-05T18:00:00Z');
    for (let index = 1; index <= 6; index += 1) {
      await insertEvent({ name: `Tie ${index}`, dateTime: sameMoment });
    }

    const pages = await Promise.all([1, 2, 3].map((page) => getEvents(`${path}?page=${page}&pageSize=2`)));

    const seen = pages.flatMap(namesIn);
    expect(new Set(seen).size).toBe(6);
  });

  it('does not count events that have already started', async () => {
    await insertEvents(2);
    await insertEvent({ name: 'Over', dateTime: new Date('2020-01-01T18:00:00Z') });

    const response = await getEvents(path);

    expect(response.headers['x-total-count']).toBe('2');
  });

  it.each([
    ['page=0', 'page'],
    ['page=-1', 'page'],
    ['page=1.5', 'page'],
    ['page=abc', 'page'],
    ['pageSize=0', 'pageSize'],
    ['pageSize=101', 'pageSize'],
    ['pageSize=2.5', 'pageSize'],
    ['pageSize=abc', 'pageSize'],
  ])('rejects %s with 400', async (query, field) => {
    const response = await getEvents(`${path}?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain(field);
  });
});

describe('pagination of GET /api/events/search with filters', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('counts only the events that match the filters, across all pages', async () => {
    await insertEvents(4, { category: 'SPORTS' });
    await insertEvents(3, { category: 'CONCERT' });

    const response = await getEvents('/api/events/search?category=SPORTS&pageSize=3');

    expect(response.body).toHaveLength(3);
    expect(response.headers['x-total-count']).toBe('4');
  });
});

describe('X-Total-Count for a browser on another origin', () => {
  it('is listed in Access-Control-Expose-Headers so a separately hosted frontend can read it', async () => {
    const corsApp = buildTestApp({ allowedOrigins: ['https://app.example.com'] });

    const response = await request(corsApp)
      .get('/api/events')
      .set('Authorization', bearerFor('USER'))
      .set('Origin', 'https://app.example.com');

    expect(response.headers['access-control-expose-headers']).toMatch(/x-total-count/i);
  });
});
