import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';
import { insertBooking, insertEvent, insertUser } from '../helpers/factories';

const app = buildTestApp();

function cancelBooking(bookingId: string, authorization: string) {
  return request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', authorization);
}

async function seatsLeft(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

async function statusOf(bookingId: string) {
  return (await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status;
}

/** An owner with a CONFIRMED booking of 3 tickets on an event that now has 7 seats left. */
async function ownerWithBooking(eventOverrides: Parameters<typeof insertEvent>[0] = {}) {
  const owner = await insertUser();
  const event = await insertEvent({ seatsAvailable: 7, ...eventOverrides });
  const booking = await insertBooking({ userId: owner.id, eventId: event.id, tickets: 3 });
  return { owner, event, booking, authorization: bearerFor('USER', owner.id) };
}

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets the owner cancel: 200, status CANCELLED, time stamped and the seats returned', async () => {
    const { booking, event, authorization } = await ownerWithBooking();
    const before = Date.now();

    const response = await cancelBooking(booking.id, authorization);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: booking.id, status: 'CANCELLED', tickets: 3 });
    const cancelledAt = new Date(response.body.cancelledAt).getTime();
    expect(cancelledAt).toBeGreaterThanOrEqual(before - 1000);
    expect(cancelledAt).toBeLessThanOrEqual(Date.now() + 1000);
    expect(await statusOf(booking.id)).toBe('CANCELLED');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('answers 403 for another user and changes nothing', async () => {
    const { booking, event } = await ownerWithBooking();
    const stranger = await insertUser();

    const response = await cancelBooking(booking.id, bearerFor('USER', stranger.id));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('answers 403 even for an admin who is not the owner', async () => {
    const { booking, event } = await ownerWithBooking();
    const admin = await insertUser({ role: 'ADMIN' });

    const response = await cancelBooking(booking.id, bearerFor('ADMIN', admin.id));

    expect(response.status).toBe(403);
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('answers 409 BOOKING_ALREADY_CANCELLED the second time and returns the seats only once', async () => {
    const { booking, event, authorization } = await ownerWithBooking();

    const first = await cancelBooking(booking.id, authorization);
    const second = await cancelBooking(booking.id, authorization);

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('answers 400 EVENT_ALREADY_STARTED once the event has started, and changes nothing', async () => {
    const { booking, event, authorization } = await ownerWithBooking({
      dateTime: new Date('2020-01-01T18:00:00Z'),
    });

    const response = await cancelBooking(booking.id, authorization);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('answers 404 NOT_FOUND for a booking that does not exist', async () => {
    const user = await insertUser();

    const response = await cancelBooking('00000000-0000-4000-8000-000000000000', bearerFor('USER', user.id));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers 401 without a token', async () => {
    const { booking } = await ownerWithBooking();

    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`);

    expect(response.status).toBe(401);
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
  });

  it('reopens a sold-out event so someone else can book the freed seats', async () => {
    const { booking, event, authorization } = await ownerWithBooking({ seatsAvailable: 0 });
    const buyer = await insertUser();
    const buyerAuthorization = bearerFor('USER', buyer.id);
    const soldOut = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', buyerAuthorization)
      .send({ tickets: 3 });
    expect(soldOut.status).toBe(400);

    await cancelBooking(booking.id, authorization);
    const afterCancel = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', buyerAuthorization)
      .send({ tickets: 3 });

    expect(afterCancel.status).toBe(201);
    expect(await seatsLeft(event.id)).toBe(0);
  });

  it('returns the seats once when the same cancellation is sent many times at the same moment', async () => {
    const { booking, event, authorization } = await ownerWithBooking();

    const responses = await Promise.all(
      Array.from({ length: 15 }, () => cancelBooking(booking.id, authorization)),
    );

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(14);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('keeps seats and bookings consistent while people cancel and book the same event at once', async () => {
    const TOTAL_SEATS = 20;
    const event = await insertEvent({ seatsAvailable: 0 });
    const holders = await Promise.all(Array.from({ length: 10 }, () => insertUser()));
    const bookings = await Promise.all(
      holders.map((holder) => insertBooking({ userId: holder.id, eventId: event.id, tickets: 2 })),
    );
    const newBuyers = await Promise.all(Array.from({ length: 10 }, () => insertUser()));

    const cancellations = holders.map((holder, index) =>
      cancelBooking(bookings[index].id, bearerFor('USER', holder.id)),
    );
    const purchases = newBuyers.map((buyer) =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', bearerFor('USER', buyer.id))
        .send({ tickets: 2 }),
    );
    const responses = await Promise.all([...cancellations, ...purchases]);

    const cancelResponses = responses.slice(0, 10);
    const bookResponses = responses.slice(10);
    expect(cancelResponses.every((response) => response.status === 200)).toBe(true);
    expect(bookResponses.every((response) => [201, 400].includes(response.status))).toBe(true);
    const confirmed = await prisma.booking.aggregate({
      where: { eventId: event.id, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    const remainingSeats = await seatsLeft(event.id);
    expect(remainingSeats).toBeGreaterThanOrEqual(0);
    expect((confirmed._sum.tickets ?? 0) + remainingSeats).toBe(TOTAL_SEATS);
  });
});
