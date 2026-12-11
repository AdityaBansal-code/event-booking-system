import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertBooking, insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();

function myBookings(authorization: string) {
  return request(app).get('/api/bookings/me').set('Authorization', authorization);
}

describe('GET /api/bookings/me', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).get('/api/bookings/me');

    expect(response.status).toBe(401);
  });

  it('answers an empty list for a user with no bookings', async () => {
    const user = await insertUser();

    const response = await myBookings(bearerFor('USER', user.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns only the bookings of the logged-in user', async () => {
    const me = await insertUser();
    const someoneElse = await insertUser();
    const event = await insertEvent();
    const mine = await insertBooking({ eventId: event.id, userId: me.id });
    await insertBooking({ eventId: event.id, userId: someoneElse.id });

    const response = await myBookings(bearerFor('USER', me.id));

    expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([mine.id]);
  });

  it('lists the newest booking first and includes cancelled ones', async () => {
    const me = await insertUser();
    const event = await insertEvent();
    const oldest = await insertBooking({ eventId: event.id, userId: me.id, bookedAt: new Date('2026-01-01T10:00:00Z') });
    const newest = await insertBooking({ eventId: event.id, userId: me.id, bookedAt: new Date('2026-03-01T10:00:00Z') });
    const cancelled = await insertBooking({
      eventId: event.id,
      userId: me.id,
      bookedAt: new Date('2026-02-01T10:00:00Z'),
      status: 'CANCELLED',
      cancelledAt: new Date('2026-02-02T10:00:00Z'),
    });

    const response = await myBookings(bearerFor('USER', me.id));

    expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([newest.id, cancelled.id, oldest.id]);
    expect(response.body[1]).toMatchObject({ status: 'CANCELLED', cancelledAt: '2026-02-02T10:00:00.000Z' });
  });

  it('shows what was booked, what was paid, and a summary of the event', async () => {
    const me = await insertUser();
    const event = await insertEvent({
      eventCode: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: new Date('2099-09-01T18:00:00Z'),
    });
    await insertBooking({
      eventId: event.id,
      userId: me.id,
      tickets: 3,
      unitPrice: '33.33',
      totalPrice: '99.99',
      bookedAt: new Date('2026-05-01T10:00:00Z'),
    });

    const response = await myBookings(bearerFor('USER', me.id));

    expect(response.body[0]).toEqual({
      id: expect.any(String),
      userId: me.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 33.33,
      totalPrice: 99.99,
      status: 'CONFIRMED',
      bookedAt: '2026-05-01T10:00:00.000Z',
      cancelledAt: null,
      event: {
        id: event.id,
        eventCode: 'ROCK-1',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'CONCERT',
        dateTime: '2099-09-01T18:00:00.000Z',
      },
    });
  });
});
