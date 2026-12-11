import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../src/errors/appError';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { InMemoryBookingRepository } from '../helpers/inMemoryBookingRepository';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');
const OWNER_ID = 'owner';

async function createContext() {
  const events = new InMemoryEventRepository();
  const bookings = new InMemoryBookingRepository(events);
  const service = new BookingService(events, bookings, { now: () => NOW });
  const event = await events.create({
    eventCode: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'CONCERT',
    dateTime: new Date('2026-09-01T18:00:00Z'),
    ticketPrice: 500,
    seatsAvailable: 10,
  });
  // Booking 3 tickets leaves 7 seats; cancelling should bring it back to 10.
  const booking = (await bookings.createIfSeatsAvailable({
    userId: OWNER_ID,
    eventId: event.id,
    tickets: 3,
    unitPrice: 500,
    totalPrice: 1500,
    bookedAt: new Date('2026-05-01T10:00:00Z'),
  }))!;
  return { events, bookings, service, event, booking };
}

describe('BookingService.cancel', () => {
  it('cancels the booking, stamps the time and returns the tickets to the seats', async () => {
    const { service, booking, events } = await createContext();

    const cancelled = await service.cancel(OWNER_ID, booking.id);

    expect(cancelled).toMatchObject({ id: booking.id, status: 'CANCELLED', cancelledAt: NOW });
    expect(events.events[0].seatsAvailable).toBe(10);
  });

  it('keeps the price snapshot of the cancelled booking', async () => {
    const { service, booking } = await createContext();

    const cancelled = await service.cancel(OWNER_ID, booking.id);

    expect(cancelled).toMatchObject({ unitPrice: 500, totalPrice: 1500, tickets: 3 });
  });

  it('answers NOT_FOUND for a booking that does not exist', async () => {
    const { service } = await createContext();

    await expect(service.cancel(OWNER_ID, 'missing-id')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('refuses a user who does not own the booking and changes nothing', async () => {
    const { service, booking, bookings, events } = await createContext();

    const attempt = service.cancel('someone-else', booking.id);

    await expect(attempt).rejects.toBeInstanceOf(ForbiddenError);
    expect(bookings.bookings[0].status).toBe('CONFIRMED');
    expect(events.events[0].seatsAvailable).toBe(7);
  });

  it('refuses a second cancellation with BOOKING_ALREADY_CANCELLED and does not return the seats twice', async () => {
    const { service, booking, events } = await createContext();
    await service.cancel(OWNER_ID, booking.id);

    const second = service.cancel(OWNER_ID, booking.id);

    await expect(second).rejects.toBeInstanceOf(ConflictError);
    await expect(second).rejects.toMatchObject({ code: 'BOOKING_ALREADY_CANCELLED' });
    expect(events.events[0].seatsAvailable).toBe(10);
  });

  it('tells a stranger about ownership before revealing whether the booking is cancelled', async () => {
    const { service, booking } = await createContext();
    await service.cancel(OWNER_ID, booking.id);

    const attempt = service.cancel('someone-else', booking.id);

    await expect(attempt).rejects.toBeInstanceOf(ForbiddenError);
  });

  it.each([
    ['has already started', new Date('2026-05-31T10:00:00Z')],
    ['is starting right now', NOW],
  ])('refuses to cancel once the event %s', async (_description, dateTime) => {
    const { service, booking, events, bookings } = await createContext();
    events.events[0].dateTime = dateTime;

    const attempt = service.cancel(OWNER_ID, booking.id);

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
    expect(bookings.bookings[0].status).toBe('CONFIRMED');
    expect(events.events[0].seatsAvailable).toBe(7);
  });

  it('reports an already cancelled booking as such even after its event started', async () => {
    const { service, booking, events } = await createContext();
    await service.cancel(OWNER_ID, booking.id);
    events.events[0].dateTime = new Date('2026-05-31T10:00:00Z');

    const attempt = service.cancel(OWNER_ID, booking.id);

    await expect(attempt).rejects.toMatchObject({ code: 'BOOKING_ALREADY_CANCELLED' });
  });

  it('answers 409 and returns the seats only once when a concurrent request cancels first', async () => {
    const { service, booking, bookings, events } = await createContext();
    // Another request cancels (and returns the seats) after our checks but before our write.
    bookings.beforeNextCancel = () => {
      bookings.bookings[0].status = 'CANCELLED';
      events.events[0].seatsAvailable += 3;
    };

    const attempt = service.cancel(OWNER_ID, booking.id);

    await expect(attempt).rejects.toMatchObject({ code: 'BOOKING_ALREADY_CANCELLED' });
    expect(events.events[0].seatsAvailable).toBe(10);
  });

  it('asks the user to retry when the write fails but nothing explains why', async () => {
    const { service, booking, bookings, events } = await createContext();
    bookings.failNextCancelWithoutChange = true;

    const attempt = service.cancel(OWNER_ID, booking.id);

    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({ code: 'CANCELLATION_CONFLICT' });
    expect(events.events[0].seatsAvailable).toBe(7);
  });

  it('answers EVENT_ALREADY_STARTED when the event starts between the checks and the write', async () => {
    const { service, booking, bookings, events } = await createContext();
    bookings.beforeNextCancel = () => {
      events.events[0].dateTime = new Date('2026-05-31T10:00:00Z');
    };

    const attempt = service.cancel(OWNER_ID, booking.id);

    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
    expect(bookings.bookings[0].status).toBe('CONFIRMED');
    expect(events.events[0].seatsAvailable).toBe(7);
  });
});
