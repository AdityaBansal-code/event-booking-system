import { ConflictError, ValidationError } from '../../errors/appError';
import { Clock } from '../../domain/clock';
import { Event, EventFilters, EventRepository, NewEvent } from './event.repository';

function normaliseEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates an event. Codes are stored upper-case so "rock-1" and "ROCK-1" cannot both exist,
   * and an event cannot be created in the past because nobody could ever book it.
   */
  async create(input: NewEvent): Promise<Event> {
    const eventCode = normaliseEventCode(input.eventCode);

    if (input.dateTime <= this.clock.now()) {
      throw new ValidationError('Event date must be in the future');
    }

    if (await this.events.findByCode(eventCode)) {
      throw new ConflictError('DUPLICATE_EVENT_CODE', `Event code ${eventCode} is already in use`);
    }

    return this.events.create({ ...input, eventCode });
  }

  /**
   * Lists upcoming events, optionally filtered. The plain list and the search endpoint
   * both use this, so an event that has already started never shows up in either.
   */
  async findUpcoming(filters: EventFilters = {}): Promise<Event[]> {
    if (filters.from && filters.to && filters.from > filters.to) {
      throw new ValidationError('The start date must not be after the end date');
    }

    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ValidationError('The minimum price must not be above the maximum price');
    }

    return this.events.search({ ...filters, upcomingAfter: this.clock.now() });
  }
}
