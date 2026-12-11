import { randomUUID } from 'crypto';
import { Booking as BookingRow, PrismaClient } from '@prisma/client';
import { Event } from '../events/event.repository';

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

/** Just enough of the event to show a booking in a list. */
export type EventSummary = Pick<Event, 'id' | 'eventCode' | 'name' | 'venue' | 'category' | 'dateTime'>;

export interface BookingWithEvent extends Booking {
  event: EventSummary;
}

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface BookingRepository {
  /**
   * Takes the seats and records the booking as one atomic step.
   * Returns null when there are not enough seats left at that moment.
   */
  createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null>;
  /** All of a user's bookings, cancelled ones included, newest first. */
  findByUser(userId: string): Promise<BookingWithEvent[]>;
}

// Prisma returns money as Decimal; the API exposes it as a plain number.
function toBooking(row: BookingRow): Booking {
  return { ...row, unitPrice: row.unitPrice.toNumber(), totalPrice: row.totalPrice.toNumber() };
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Reserving the seats and recording the booking happen in ONE SQL statement.
   *
   * The conditional UPDATE checks and decrements together, so two simultaneous bookings cannot
   * both pass: the second waits for the row lock, then re-evaluates "seatsAvailable >= tickets"
   * against the already reduced value. The INSERT only selects from the rows the UPDATE
   * returned, so no seats means no booking row, and either both writes happen or neither does.
   *
   * It is a single statement, and not a Prisma interactive transaction, because a transaction
   * holds a pooled connection across four round trips. In a flash sale that exhausts the pool
   * and requests time out while seats stay unsold. One round trip frees connections much sooner.
   */
  async createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null> {
    const rows = await this.prisma.$queryRaw<BookingRow[]>`
      WITH reserved AS (
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${newBooking.tickets}
        WHERE "id" = ${newBooking.eventId} AND "seatsAvailable" >= ${newBooking.tickets}
        RETURNING "id"
      )
      INSERT INTO "Booking"
        ("id", "userId", "eventId", "tickets", "unitPrice", "totalPrice", "status", "bookedAt")
      SELECT
        ${randomUUID()},
        ${newBooking.userId},
        reserved."id",
        ${newBooking.tickets},
        ${String(newBooking.unitPrice)}::numeric,
        ${String(newBooking.totalPrice)}::numeric,
        'CONFIRMED'::"BookingStatus",
        (${newBooking.bookedAt.toISOString()}::timestamptz AT TIME ZONE 'UTC')
      FROM reserved
      RETURNING "id", "userId", "eventId", "tickets", "unitPrice", "totalPrice", "status", "bookedAt", "cancelledAt"`;

    return rows.length === 0 ? null : toBooking(rows[0]);
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    const rows = await this.prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
      include: {
        event: {
          select: { id: true, eventCode: true, name: true, venue: true, category: true, dateTime: true },
        },
      },
    });

    return rows.map(({ event, ...row }) => ({ ...toBooking(row), event }));
  }
}
