import { Prisma, PrismaClient } from '@prisma/client';

export const EVENT_CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type NewEvent = Omit<Event, 'id'>;

/** Seats are deliberately not editable here: they change only through add-seats, booking and cancelling. */
export type EventChanges = Partial<Omit<NewEvent, 'seatsAvailable'>>;

/** Every filter is optional; the ones given are combined with AND. */
export interface EventFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface Paging {
  /** 1-based. */
  page: number;
  pageSize: number;
}

export interface EventSearchCriteria extends EventFilters, Paging {
  /** Only events starting after this moment are returned. */
  upcomingAfter: Date;
}

/** One page of matches, plus how many events match in total across all pages. */
export interface EventPage {
  events: Event[];
  total: number;
}

/** Figures about the events that have not started yet, for the admin's overview. */
export interface EventSummary {
  upcomingEvents: number;
  /** Seats left across all upcoming events. */
  seatsAvailable: number;
  /** Events with seats left, but few. */
  almostFull: number;
  soldOut: number;
}

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface EventRepository {
  findByCode(eventCode: string): Promise<Event | null>;
  findById(id: string): Promise<Event | null>;
  create(newEvent: NewEvent): Promise<Event>;
  update(id: string, changes: EventChanges): Promise<Event>;
  /** Adds to the current seat count in the database, so simultaneous additions all count. */
  addSeats(id: string, seats: number): Promise<Event>;
  hasConfirmedBookings(id: string): Promise<boolean>;
  /** Removes the event together with its cancelled bookings. */
  delete(id: string): Promise<void>;
  /** Counts of the upcoming events; "almost full" means 1 up to this many seats left. */
  summarizeUpcoming(upcomingAfter: Date, almostFullSeats: number): Promise<EventSummary>;
  /** One page of the matching events, soonest first. */
  search(criteria: EventSearchCriteria): Promise<EventPage>;
}

/**
 * Prisma's `contains` becomes a SQL ILIKE but does not escape the pattern characters, so a
 * search for "%" would match every event. Backslash is Postgres's default escape character.
 */
function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByCode(eventCode: string): Promise<Event | null> {
    const row = await this.prisma.event.findUnique({ where: { eventCode } });
    return row && this.toEvent(row);
  }

  async findById(id: string): Promise<Event | null> {
    const row = await this.prisma.event.findUnique({ where: { id } });
    return row && this.toEvent(row);
  }

  async create(newEvent: NewEvent): Promise<Event> {
    const row = await this.prisma.event.create({ data: newEvent });
    return this.toEvent(row);
  }

  async update(id: string, changes: EventChanges): Promise<Event> {
    const row = await this.prisma.event.update({ where: { id }, data: changes });
    return this.toEvent(row);
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    // increment runs inside the UPDATE itself; reading the count first would lose concurrent additions.
    const row = await this.prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } },
    });
    return this.toEvent(row);
  }

  async hasConfirmedBookings(id: string): Promise<boolean> {
    const confirmedCount = await this.prisma.booking.count({
      where: { eventId: id, status: 'CONFIRMED' },
    });
    return confirmedCount > 0;
  }

  async delete(id: string): Promise<void> {
    // Only CANCELLED bookings are removed. If a booking was confirmed after the service's check,
    // the foreign key rejects the event delete instead of silently erasing someone's booking.
    await this.prisma.$transaction([
      this.prisma.booking.deleteMany({ where: { eventId: id, status: 'CANCELLED' } }),
      this.prisma.event.delete({ where: { id } }),
    ]);
  }

  async search(criteria: EventSearchCriteria): Promise<EventPage> {
    const where: Prisma.EventWhereInput = {
      name: criteria.name ? { contains: escapeLikePattern(criteria.name), mode: 'insensitive' } : undefined,
      venue: criteria.venue ? { contains: escapeLikePattern(criteria.venue), mode: 'insensitive' } : undefined,
      category: criteria.category,
      dateTime: { gt: criteria.upcomingAfter, gte: criteria.from, lte: criteria.to },
      ticketPrice: { gte: criteria.minPrice, lte: criteria.maxPrice },
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        // The id breaks ties, so events starting at the same moment never swap pages between requests.
        orderBy: [{ dateTime: 'asc' }, { id: 'asc' }],
        skip: (criteria.page - 1) * criteria.pageSize,
        take: criteria.pageSize,
      }),
    ]);

    return { events: rows.map((row) => this.toEvent(row)), total };
  }

  async summarizeUpcoming(upcomingAfter: Date, almostFullSeats: number): Promise<EventSummary> {
    const upcoming: Prisma.EventWhereInput = { dateTime: { gt: upcomingAfter } };

    const [upcomingEvents, totals, almostFull, soldOut] = await this.prisma.$transaction([
      this.prisma.event.count({ where: upcoming }),
      this.prisma.event.aggregate({ where: upcoming, _sum: { seatsAvailable: true } }),
      this.prisma.event.count({ where: { ...upcoming, seatsAvailable: { gte: 1, lte: almostFullSeats } } }),
      this.prisma.event.count({ where: { ...upcoming, seatsAvailable: 0 } }),
    ]);

    return { upcomingEvents, seatsAvailable: totals._sum.seatsAvailable ?? 0, almostFull, soldOut };
  }

  // Prisma returns money as Decimal; the API exposes it as a plain number.
  private toEvent(row: Awaited<ReturnType<PrismaClient['event']['findUniqueOrThrow']>>): Event {
    return {
      id: row.id,
      eventCode: row.eventCode,
      name: row.name,
      venue: row.venue,
      category: row.category,
      dateTime: row.dateTime,
      ticketPrice: row.ticketPrice.toNumber(),
      seatsAvailable: row.seatsAvailable,
    };
  }
}
