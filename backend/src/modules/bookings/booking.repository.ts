import { PrismaClient } from '@prisma/client';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  /** Ticket price at the moment of booking; later price changes never touch it. */
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export type NewBooking = Pick<
  Booking,
  'userId' | 'eventId' | 'tickets' | 'unitPrice' | 'totalPrice' | 'bookedAt'
>;

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface BookingRepository {
  /**
   * Takes the seats and records the booking as one atomic step.
   * Returns null when there are not enough seats left at that moment.
   */
  createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null> {
    return this.prisma.$transaction(async (transaction) => {
      // One conditional UPDATE does the check and the decrement together. Two simultaneous
      // bookings cannot both pass the check, because the second UPDATE waits for the row lock
      // and then re-evaluates "seatsAvailable >= tickets" against the already reduced value.
      const { count } = await transaction.event.updateMany({
        where: { id: newBooking.eventId, seatsAvailable: { gte: newBooking.tickets } },
        data: { seatsAvailable: { decrement: newBooking.tickets } },
      });

      if (count === 0) {
        return null;
      }

      const row = await transaction.booking.create({ data: newBooking });
      return {
        ...row,
        unitPrice: row.unitPrice.toNumber(),
        totalPrice: row.totalPrice.toNumber(),
      };
    });
  }
}
