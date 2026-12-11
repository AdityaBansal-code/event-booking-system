import { Clock } from '../../domain/clock';
import { multiplyPrice } from '../../domain/money';
import { NotFoundError, ValidationError } from '../../errors/appError';
import { EventRepository } from '../events/event.repository';
import { Booking, BookingRepository, BookingWithEvent } from './booking.repository';

function notEnoughSeats(seatsAvailable: number): ValidationError {
  if (seatsAvailable === 0) {
    return new ValidationError('This event is sold out', 'TICKETS_EXCEED_AVAILABLE');
  }

  const noun = seatsAvailable === 1 ? 'seat is' : 'seats are';
  return new ValidationError(`Only ${seatsAvailable} ${noun} available`, 'TICKETS_EXCEED_AVAILABLE');
}

export class BookingService {
  constructor(
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Books tickets for a user. The total is the price at this moment times the tickets, and is
   * stored with the booking so later price changes never alter what the user was charged.
   * The checks below give clear error messages; the repository then re-checks the seats
   * atomically, which is what actually prevents overselling under concurrent requests.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<Booking> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('Tickets must be a whole number of at least 1', 'INVALID_TICKET_COUNT');
    }

    const event = await this.events.findById(eventId);

    if (!event) {
      throw new NotFoundError('Event not found');
    }

    const now = this.clock.now();

    if (event.dateTime <= now) {
      throw new ValidationError('This event has already started', 'EVENT_ALREADY_STARTED');
    }

    if (tickets > event.seatsAvailable) {
      throw notEnoughSeats(event.seatsAvailable);
    }

    const booking = await this.bookings.createIfSeatsAvailable({
      userId,
      eventId,
      tickets,
      unitPrice: event.ticketPrice,
      totalPrice: multiplyPrice(event.ticketPrice, tickets),
      bookedAt: now,
    });

    if (!booking) {
      throw new ValidationError('The remaining seats were just taken', 'TICKETS_EXCEED_AVAILABLE');
    }

    return booking;
  }

  /** The user's own bookings, newest first, cancelled ones included. */
  listForUser(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.findByUser(userId);
  }
}
