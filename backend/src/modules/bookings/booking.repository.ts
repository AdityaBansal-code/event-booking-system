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

export interface CancelRequest {
  bookingId: string;
  userId: string;
  /** Also the reference time for "has the event started?", so both use the same instant. */
  cancelledAt: Date;
}

const EVENT_SUMMARY_SELECT = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  dateTime: true,
} as const;

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface BookingRepository {
  /**
   * Takes the seats and records the booking as one atomic step.
   * Returns null when there are not enough seats left at that moment.
   */
  createIfSeatsAvailable(newBooking: NewBooking): Promise<Booking | null>;
  /** All of a user's bookings, cancelled ones included, newest first. */
  findByUser(userId: string): Promise<BookingWithEvent[]>;
  findById(id: string): Promise<BookingWithEvent | null>;
  /**
   * Cancels the booking and returns its tickets to the event's seats as one atomic step.
   * Returns null unless the booking is still CONFIRMED, belongs to this user, and its event has not started.
   */
  cancelIfConfirmed(request: CancelRequest): Promise<Booking | null>;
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
      include: { event: { select: EVENT_SUMMARY_SELECT } },
    });

    return rows.map(({ event, ...row }) => ({ ...toBooking(row), event }));
  }

  async findById(id: string): Promise<BookingWithEvent | null> {
    const row = await this.prisma.booking.findUnique({
      where: { id },
      include: { event: { select: EVENT_SUMMARY_SELECT } },
    });

    if (!row) {
      return null;
    }

    const { event, ...booking } = row;
    return { ...toBooking(booking), event };
  }

  /**
   * Cancelling and returning the seats happen in ONE SQL statement.
   *
   * The first UPDATE only matches a booking that is still CONFIRMED, owned by this user, whose
   * event has not started. A second simultaneous cancel waits for the row lock, then re-checks
   * "status = CONFIRMED" against the committed row, finds CANCELLED, and matches nothing, so the
   * seats are returned at most once. The seat UPDATE reads from the first one's RETURNING rows,
   * so seats only come back for a booking that was really cancelled by this statement.
   *
   * Locks are taken booking first, then event. Booking only locks the event row, so the two
   * paths cannot wait on each other in a cycle: no deadlock.
   */
  async cancelIfConfirmed({ bookingId, userId, cancelledAt }: CancelRequest): Promise<Booking | null> {
    const cancelledAtIso = cancelledAt.toISOString();

    const rows = await this.prisma.$queryRaw<BookingRow[]>`
      WITH cancelled AS (
        UPDATE "Booking" AS target_booking
        SET "status" = 'CANCELLED'::"BookingStatus",
            "cancelledAt" = (${cancelledAtIso}::timestamptz AT TIME ZONE 'UTC')
        FROM "Event" AS target_event
        WHERE target_booking."id" = ${bookingId}
          AND target_booking."userId" = ${userId}
          AND target_booking."status" = 'CONFIRMED'::"BookingStatus"
          AND target_event."id" = target_booking."eventId"
          AND target_event."dateTime" > (${cancelledAtIso}::timestamptz AT TIME ZONE 'UTC')
        RETURNING target_booking."id", target_booking."userId", target_booking."eventId",
                  target_booking."tickets", target_booking."unitPrice", target_booking."totalPrice",
                  target_booking."status", target_booking."bookedAt", target_booking."cancelledAt"
      ),
      returned_seats AS (
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" + cancelled."tickets"
        FROM cancelled
        WHERE "Event"."id" = cancelled."eventId"
        RETURNING "Event"."id"
      )
      SELECT * FROM cancelled`;

    return rows.length === 0 ? null : toBooking(rows[0]);
  }
}
