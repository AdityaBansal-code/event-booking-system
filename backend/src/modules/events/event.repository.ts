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

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface EventRepository {
  findByCode(eventCode: string): Promise<Event | null>;
  create(newEvent: NewEvent): Promise<Event>;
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
