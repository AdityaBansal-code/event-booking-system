import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertBooking, insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();

function deleteEvent(id: string, authorization = bearerFor('ADMIN')) {
  return request(app).delete(`/api/events/${id}`).set('Authorization', authorization);
}

describe('DELETE /api/events/:id', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('deletes an event that has no bookings and answers 204', async () => {
    const event = await insertEvent();

    const response = await deleteEvent(event.id);

    expect(response.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
  });

  it('answers 409 EVENT_HAS_BOOKINGS when a booking is still confirmed, and keeps everything', async () => {
    const event = await insertEvent();
    const user = await insertUser();
    await insertBooking({ eventId: event.id, userId: user.id, status: 'CONFIRMED' });

    const response = await deleteEvent(event.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count()).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });

  it('deletes an event whose bookings are all cancelled, together with those bookings', async () => {
    const event = await insertEvent();
    const user = await insertUser();
    await insertBooking({ eventId: event.id, userId: user.id, status: 'CANCELLED' });

    const response = await deleteEvent(event.id);

    expect(response.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('answers 404 NOT_FOUND for an event that does not exist', async () => {
    const response = await deleteEvent('00000000-0000-4000-8000-000000000000');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers 403 for a regular user and deletes nothing', async () => {
    const event = await insertEvent();

    const response = await deleteEvent(event.id, bearerFor('USER'));

    expect(response.status).toBe(403);
    expect(await prisma.event.count()).toBe(1);
  });

  it('answers 401 without a token', async () => {
    const event = await insertEvent();

    const response = await request(app).delete(`/api/events/${event.id}`);

    expect(response.status).toBe(401);
  });
});
