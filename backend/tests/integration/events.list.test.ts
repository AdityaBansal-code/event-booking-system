import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/factories';

const app = buildTestApp();

function getEvents(path: string, authorization = bearerFor('USER')) {
  return request(app).get(path).set('Authorization', authorization);
}

function namesIn(response: request.Response): string[] {
  return response.body.map((event: { name: string }) => event.name);
}

describe('GET /api/events', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(401);
  });

  it('lists only upcoming events, soonest first', async () => {
    await insertEvent({ name: 'Later', dateTime: new Date('2099-12-01T18:00:00Z') });
    await insertEvent({ name: 'Already over', dateTime: new Date('2020-01-01T18:00:00Z') });
    await insertEvent({ name: 'Sooner', dateTime: new Date('2099-06-01T18:00:00Z') });

    const response = await getEvents('/api/events');

    expect(response.status).toBe(200);
    expect(namesIn(response)).toEqual(['Sooner', 'Later']);
  });

  it('returns every event field, with the price as a number', async () => {
    await insertEvent({ eventCode: 'ROCK-1', ticketPrice: '499.50' });

    const response = await getEvents('/api/events');

    expect(response.body[0]).toEqual({
      id: expect.any(String),
      eventCode: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: '2099-09-01T18:00:00.000Z',
      ticketPrice: 499.5,
      seatsAvailable: 100,
    });
  });

  it('answers an empty list when there are no upcoming events', async () => {
    const response = await getEvents('/api/events');

    expect(response.body).toEqual([]);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).get('/api/events/search');

    expect(response.status).toBe(401);
  });

  it('without filters behaves like the plain list', async () => {
    await insertEvent({ name: 'One' });
    await insertEvent({ name: 'Past', dateTime: new Date('2020-01-01T18:00:00Z') });

    const search = await getEvents('/api/events/search');
    const list = await getEvents('/api/events');

    expect(search.body).toEqual(list.body);
  });

  it('finds events by part of the name, ignoring letter case', async () => {
    await insertEvent({ name: 'Summer Rock Fest' });
    await insertEvent({ name: 'Jazz Evening' });

    const response = await getEvents('/api/events/search?name=rock');

    expect(namesIn(response)).toEqual(['Summer Rock Fest']);
  });

  it('finds events by part of the venue, ignoring letter case', async () => {
    await insertEvent({ name: 'At the arena', venue: 'City Arena' });
    await insertEvent({ name: 'At the hall', venue: 'Town Hall' });

    const response = await getEvents('/api/events/search?venue=ARENA');

    expect(namesIn(response)).toEqual(['At the arena']);
  });

  it('finds events by category', async () => {
    await insertEvent({ name: 'Match', category: 'SPORTS' });
    await insertEvent({ name: 'Gig', category: 'CONCERT' });

    const response = await getEvents('/api/events/search?category=SPORTS');

    expect(namesIn(response)).toEqual(['Match']);
  });

  it('filters by date range, including events exactly on the bounds', async () => {
    await insertEvent({ name: 'Before', dateTime: new Date('2099-01-01T10:00:00Z') });
    await insertEvent({ name: 'On start', dateTime: new Date('2099-02-01T10:00:00Z') });
    await insertEvent({ name: 'Inside', dateTime: new Date('2099-02-15T10:00:00Z') });
    await insertEvent({ name: 'On end', dateTime: new Date('2099-03-01T10:00:00Z') });
    await insertEvent({ name: 'After', dateTime: new Date('2099-04-01T10:00:00Z') });

    const response = await getEvents(
      '/api/events/search?from=2099-02-01T10:00:00Z&to=2099-03-01T10:00:00Z',
    );

    expect(namesIn(response)).toEqual(['On start', 'Inside', 'On end']);
  });

  it('filters by price range, including events exactly on the bounds', async () => {
    await insertEvent({ name: 'Cheap', ticketPrice: '99.99' });
    await insertEvent({ name: 'At minimum', ticketPrice: '100.00' });
    await insertEvent({ name: 'At maximum', ticketPrice: '200.00' });
    await insertEvent({ name: 'Pricey', ticketPrice: '200.01' });

    const response = await getEvents('/api/events/search?minPrice=100&maxPrice=200');

    expect(namesIn(response).sort()).toEqual(['At maximum', 'At minimum']);
  });

  it('combines filters, so an event must match all of them', async () => {
    await insertEvent({ name: 'Rock Fest', category: 'CONCERT', ticketPrice: '50.00' });
    await insertEvent({ name: 'Rock Quiz', category: 'OTHER', ticketPrice: '50.00' });
    await insertEvent({ name: 'Rock Gala', category: 'CONCERT', ticketPrice: '500.00' });

    const response = await getEvents('/api/events/search?name=rock&category=CONCERT&maxPrice=100');

    expect(namesIn(response)).toEqual(['Rock Fest']);
  });

  it('never returns events that have already started, even if the range includes them', async () => {
    await insertEvent({ name: 'Already over', dateTime: new Date('2020-01-01T18:00:00Z') });

    const response = await getEvents('/api/events/search?from=2019-01-01T00:00:00Z');

    expect(response.body).toEqual([]);
  });

  it.each([
    ['a start date after the end date', 'from=2099-03-01T00:00:00Z&to=2099-02-01T00:00:00Z'],
    ['a minimum price above the maximum', 'minPrice=200&maxPrice=100'],
    ['an invalid date', 'from=next-friday'],
    ['a negative price', 'minPrice=-5'],
    ['a price that is not a number', 'maxPrice=cheap'],
    ['an unknown category', 'category=PARTY'],
  ])('answers 400 VALIDATION_ERROR for %s', async (_description, query) => {
    const response = await getEvents(`/api/events/search?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
