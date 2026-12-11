import { BookingService } from '../../src/modules/bookings/booking.service';
import { EventService } from '../../src/modules/events/event.service';
import { InMemoryBookingRepository } from '../helpers/inMemoryBookingRepository';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');
const clock = { now: () => NOW };

const baseEvent = {
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT' as const,
  dateTime: new Date('2026-09-01T18:00:00Z'),
  ticketPrice: 500,
  seatsAvailable: 10,
};

describe('EventService.addSeats limits', () => {
  async function eventWithSeats(seatsAvailable: number) {
    const events = new InMemoryEventRepository();
    const service = new EventService(events, clock);
    const event = await service.create({ ...baseEvent, seatsAvailable });
    return { events, service, event };
  }

  it('accepts additions that bring the event exactly to the largest seat count the database can hold', async () => {
    const { service, event } = await eventWithSeats(2_147_483_000);

    const updated = await service.addSeats(event.id, 647);

    expect(updated.seatsAvailable).toBe(2_147_483_647);
  });

  it.each([
    ['one seat over the largest count', 2_147_483_000, 648],
    ['a single huge addition', 10, 3_000_000_000],
  ])('rejects %s with SEAT_LIMIT_EXCEEDED and changes nothing', async (_description, current, toAdd) => {
    const { service, event, events } = await eventWithSeats(current);

    const attempt = service.addSeats(event.id, toAdd);

    await expect(attempt).rejects.toMatchObject({ statusCode: 400, code: 'SEAT_LIMIT_EXCEEDED' });
    expect(events.events[0].seatsAvailable).toBe(current);
  });
});

describe('BookingService.book total price limit', () => {
  async function bookingContext(ticketPrice: number) {
    const events = new InMemoryEventRepository();
    const bookings = new InMemoryBookingRepository(events);
    const service = new BookingService(events, bookings, clock);
    const event = await events.create({ ...baseEvent, ticketPrice, seatsAvailable: 10 });
    return { events, bookings, service, event };
  }

  it('accepts a total exactly at the largest amount the database can store', async () => {
    const { service, event } = await bookingContext(33_333_333.33);

    const booking = await service.book('user-1', event.id, 3);

    expect(booking.totalPrice).toBe(99_999_999.99);
  });

  it('rejects a total above that with BOOKING_TOTAL_TOO_LARGE and changes nothing', async () => {
    const { service, event, events, bookings } = await bookingContext(33_333_333.33);

    const attempt = service.book('user-1', event.id, 4);

    await expect(attempt).rejects.toMatchObject({ statusCode: 400, code: 'BOOKING_TOTAL_TOO_LARGE' });
    expect(events.events[0].seatsAvailable).toBe(10);
    expect(bookings.bookings).toHaveLength(0);
  });
});
