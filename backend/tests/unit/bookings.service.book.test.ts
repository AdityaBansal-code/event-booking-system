import { NotFoundError, ValidationError } from '../../src/errors/appError';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { InMemoryBookingRepository } from '../helpers/inMemoryBookingRepository';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');
const USER_ID = 'user-1';

async function createContext(eventOverrides: { ticketPrice?: number; seatsAvailable?: number; dateTime?: Date } = {}) {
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
    ...eventOverrides,
  });
  return { events, bookings, service, event };
}

describe('BookingService.book', () => {
  it('creates a CONFIRMED booking for the user, with the booking time and the price snapshot', async () => {
    const { service, event } = await createContext({ ticketPrice: 500 });

    const booking = await service.book(USER_ID, event.id, 2);

    expect(booking).toEqual({
      id: expect.any(String),
      userId: USER_ID,
      eventId: event.id,
      tickets: 2,
      unitPrice: 500,
      totalPrice: 1000,
      status: 'CONFIRMED',
      bookedAt: NOW,
      cancelledAt: null,
    });
  });

  it('calculates the total without floating point drift (33.33 x 3 = 99.99)', async () => {
    const { service, event } = await createContext({ ticketPrice: 33.33 });

    const booking = await service.book(USER_ID, event.id, 3);

    expect(booking.totalPrice).toBe(99.99);
  });

  it('takes the booked tickets off the available seats', async () => {
    const { service, event, events } = await createContext({ seatsAvailable: 10 });

    await service.book(USER_ID, event.id, 4);

    expect(events.events[0].seatsAvailable).toBe(6);
  });

  it('accepts exactly the seats that are left, which sells the event out', async () => {
    const { service, event, events } = await createContext({ seatsAvailable: 3 });

    await service.book(USER_ID, event.id, 3);

    expect(events.events[0].seatsAvailable).toBe(0);
  });

  it.each([
    ['zero', 0],
    ['negative', -1],
    ['a fraction', 1.5],
    ['not a number', Number.NaN],
  ])('rejects %s tickets with INVALID_TICKET_COUNT and changes nothing', async (_description, tickets) => {
    const { service, event, events, bookings } = await createContext({ seatsAvailable: 10 });

    const attempt = service.book(USER_ID, event.id, tickets);

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_TICKET_COUNT' });
    expect(events.events[0].seatsAvailable).toBe(10);
    expect(bookings.bookings).toHaveLength(0);
  });

  it('rejects more tickets than there are seats, says how many are left, and changes nothing', async () => {
    const { service, event, events, bookings } = await createContext({ seatsAvailable: 3 });

    const attempt = service.book(USER_ID, event.id, 4);

    await expect(attempt).rejects.toMatchObject({ code: 'TICKETS_EXCEED_AVAILABLE', message: 'Only 3 seats are available' });
    expect(events.events[0].seatsAvailable).toBe(3);
    expect(bookings.bookings).toHaveLength(0);
  });

  it('rejects any booking for a sold-out event', async () => {
    const { service, event } = await createContext({ seatsAvailable: 0 });

    const attempt = service.book(USER_ID, event.id, 1);

    await expect(attempt).rejects.toMatchObject({ code: 'TICKETS_EXCEED_AVAILABLE', message: 'This event is sold out' });
  });

  it.each([
    ['already started', new Date('2026-05-31T10:00:00Z')],
    ['starting right now', NOW],
  ])('rejects an event that is %s with EVENT_ALREADY_STARTED', async (_description, dateTime) => {
    const { service, event, events } = await createContext({ dateTime });

    const attempt = service.book(USER_ID, event.id, 1);

    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
    expect(events.events[0].seatsAvailable).toBe(10);
  });

  it('answers NOT_FOUND for an event that does not exist', async () => {
    const { service } = await createContext();

    await expect(service.book(USER_ID, 'missing-id', 1)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects the booking when the seats are taken between the check and the write', async () => {
    const { service, event, bookings } = await createContext({ seatsAvailable: 5 });
    bookings.loseNextSeatRace = true;

    const attempt = service.book(USER_ID, event.id, 2);

    await expect(attempt).rejects.toMatchObject({ code: 'TICKETS_EXCEED_AVAILABLE' });
    expect(bookings.bookings).toHaveLength(0);
  });
});
