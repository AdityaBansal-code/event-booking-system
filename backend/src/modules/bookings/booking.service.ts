import { Clock } from '../../domain/clock';
import { MAX_MONEY_AMOUNT } from '../../domain/limits';
import { multiplyPrice } from '../../domain/money';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../errors/appError';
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

    const totalPrice = multiplyPrice(event.ticketPrice, tickets);

    if (totalPrice > MAX_MONEY_AMOUNT) {
      throw new ValidationError(
        `A booking total cannot exceed ${MAX_MONEY_AMOUNT}`,
        'BOOKING_TOTAL_TOO_LARGE',
      );
    }

    const booking = await this.bookings.createIfSeatsAvailable({
      userId,
      eventId,
      tickets,
      unitPrice: event.ticketPrice,
      totalPrice,
      bookedAt: now,
    });

    if (!booking) {
      throw new ValidationError('The remaining seats were just taken', 'TICKETS_EXCEED_AVAILABLE');
    }

    return booking;
  }

  /**
   * Cancels a booking and returns its tickets to the event. The checks run in an order that
   * leaks nothing: ownership is verified before the booking's state is revealed to the caller.
   * As with booking, these checks give clear messages, while the repository's single atomic
   * statement re-checks every rule and is what makes concurrent cancellations safe.
   */
  async cancel(userId: string, bookingId: string): Promise<Booking> {
    const booking = await this.bookings.findById(bookingId);

    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    const now = this.clock.now();
    this.assertCancellable(booking, now);

    const cancelled = await this.bookings.cancelIfConfirmed({ bookingId, userId, cancelledAt: now });

    if (cancelled) {
      return cancelled;
    }

    // The atomic write matched nothing, so the world changed after our checks. Look again to
    // report which rule applies now.
    const current = await this.bookings.findById(bookingId);

    if (!current) {
      throw new NotFoundError('Booking not found');
    }

    this.assertCancellable(current, now);
    throw new ConflictError('CANCELLATION_CONFLICT', 'The booking changed while it was being cancelled, please try again');
  }

  private assertCancellable(booking: BookingWithEvent, now: Date): void {
    if (booking.status === 'CANCELLED') {
      throw new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled');
    }

    if (booking.event.dateTime <= now) {
      throw new ValidationError('This event has already started', 'EVENT_ALREADY_STARTED');
    }
  }

  /** The user's own bookings, newest first, cancelled ones included. */
  listForUser(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.findByUser(userId);
  }
}
