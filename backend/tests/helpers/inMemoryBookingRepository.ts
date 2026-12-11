import { randomUUID } from 'crypto';
import {
  Booking,
  BookingRepository,
  BookingWithEvent,
  NewBooking,
} from '../../src/modules/bookings/booking.repository';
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

  /**
   * Lets a test change the world between the service's checks and the repository write,
   * the way a concurrent request would. Runs once, just before the next cancellation is applied.
   */
  beforeNextCancel?: () => void;
  /** Makes the next cancellation write match nothing even though the booking still looks cancellable. */
  failNextCancelWithoutChange = false;

  async findById(id: string): Promise<BookingWithEvent | null> {
    const booking = this.bookings.find((candidate) => candidate.id === id);
    return booking ? this.withEvent(booking) : null;
  }

  // Mirrors the conditions of the real SQL: still CONFIRMED, same owner, event not started yet.
  async cancelIfConfirmed(request: { bookingId: string; userId: string; cancelledAt: Date }): Promise<Booking | null> {
    this.beforeNextCancel?.();
    this.beforeNextCancel = undefined;

    if (this.failNextCancelWithoutChange) {
      this.failNextCancelWithoutChange = false;
      return null;
    }

    const booking = this.bookings.find((candidate) => candidate.id === request.bookingId);
    const event = booking && this.events.events.find((candidate) => candidate.id === booking.eventId);

    const canCancel =
      booking &&
      event &&
      booking.status === 'CONFIRMED' &&
      booking.userId === request.userId &&
      event.dateTime > request.cancelledAt;

    if (!canCancel) {
      return null;
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = request.cancelledAt;
    event.seatsAvailable += booking.tickets;
    return booking;
  }

  private withEvent(booking: Booking): BookingWithEvent {
    const { id, eventCode, name, venue, category, dateTime } = this.events.events.find(
      (event) => event.id === booking.eventId,
    )!;
    return { ...booking, event: { id, eventCode, name, venue, category, dateTime } };
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings
      .filter((booking) => booking.userId === userId)
      .sort((first, second) => second.bookedAt.getTime() - first.bookedAt.getTime())
      .map((booking) => {
        const { id, eventCode, name, venue, category, dateTime } = this.events.events.find(
          (event) => event.id === booking.eventId,
        )!;
        return { ...booking, event: { id, eventCode, name, venue, category, dateTime } };
      });
  }
}
