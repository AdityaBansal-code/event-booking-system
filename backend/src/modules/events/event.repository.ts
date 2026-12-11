import { PrismaClient } from '@prisma/client';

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

export interface EventSearchCriteria extends EventFilters {
  /** Only events starting after this moment are returned. */
  upcomingAfter: Date;
}

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface EventRepository {
  findByCode(eventCode: string): Promise<Event | null>;
  create(newEvent: NewEvent): Promise<Event>;
  /** Matching events, soonest first. */
  search(criteria: EventSearchCriteria): Promise<Event[]>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByCode(eventCode: string): Promise<Event | null> {
    const row = await this.prisma.event.findUnique({ where: { eventCode } });
    return row && this.toEvent(row);
  }

  async create(newEvent: NewEvent): Promise<Event> {
    const row = await this.prisma.event.create({ data: newEvent });
    return this.toEvent(row);
  }

  async search(criteria: EventSearchCriteria): Promise<Event[]> {
    const rows = await this.prisma.event.findMany({
      where: {
        name: criteria.name ? { contains: criteria.name, mode: 'insensitive' } : undefined,
        venue: criteria.venue ? { contains: criteria.venue, mode: 'insensitive' } : undefined,
        category: criteria.category,
        dateTime: { gt: criteria.upcomingAfter, gte: criteria.from, lte: criteria.to },
        ticketPrice: { gte: criteria.minPrice, lte: criteria.maxPrice },
      },
      orderBy: { dateTime: 'asc' },
    });
    return rows.map((row) => this.toEvent(row));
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
