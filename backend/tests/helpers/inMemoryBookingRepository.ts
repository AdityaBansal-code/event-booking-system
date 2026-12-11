import { randomUUID } from 'crypto';
import { Booking, BookingRepository, NewBooking } from '../../src/modules/bookings/booking.repository';
import { InMemoryEventRepository } from './inMemoryEventRepository';

/** Fake repository that shares the fake event store, so seat changes are visible to the tests. */
export class InMemoryBookingRepository implements BookingRepository {
  readonly bookings: Booking[] = [];
  /** Lets a test simulate someone else taking the last seats between the service's check and the write. */
  loseNextSeatRace = false;

  constructor(private readonly events: InMemoryEventRepository) {}

  async createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null> {
    const event = this.events.events.find((candidate) => candidate.id === newBooking.eventId);

    if (this.loseNextSeatRace || !event || event.seatsAvailable < newBooking.tickets) {
      this.loseNextSeatRace = false;
      return null;
    }

    event.seatsAvailable -= newBooking.tickets;
    const booking: Booking = { id: randomUUID(), status: 'CONFIRMED', cancelledAt: null, ...newBooking };
    this.bookings.push(booking);
    return booking;
  }
}
