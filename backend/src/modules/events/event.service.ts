import { ConflictError, NotFoundError, ValidationError } from '../../errors/appError';
import { Clock } from '../../domain/clock';
import { ALMOST_FULL_SEATS, DEFAULT_PAGE_SIZE, MAX_SEATS_PER_EVENT } from '../../domain/limits';
import {
  Event,
  EventChanges,
  EventFilters,
  EventPage,
  EventRepository,
  EventSummary,
  NewEvent,
  Paging,
} from './event.repository';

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
   * Changes the given fields of an event. Booked prices are snapshots, so a new ticket price
   * only affects future bookings. Keeping the event's own code is not a duplicate.
   */
  async update(id: string, changes: EventChanges): Promise<Event> {
    await this.getExisting(id);

    if (changes.dateTime && changes.dateTime <= this.clock.now()) {
      throw new ValidationError('Event date must be in the future');
    }

    if (changes.eventCode === undefined) {
      return this.events.update(id, changes);
    }

    const eventCode = normaliseEventCode(changes.eventCode);
    const eventWithCode = await this.events.findByCode(eventCode);

    if (eventWithCode && eventWithCode.id !== id) {
      throw new ConflictError('DUPLICATE_EVENT_CODE', `Event code ${eventCode} is already in use`);
    }

    return this.events.update(id, { ...changes, eventCode });
  }

  /**
   * Adds seats to an event. This is the only way an admin can change the seat count;
   * update deliberately cannot, so there is one source of truth for seat accounting.
   */
  async addSeats(id: string, seats: number): Promise<Event> {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ValidationError('Seats must be a whole number of at least 1', 'INVALID_SEAT_COUNT');
    }

    const event = await this.getExisting(id);

    if (event.seatsAvailable + seats > MAX_SEATS_PER_EVENT) {
      throw new ValidationError(
        `An event cannot hold more than ${MAX_SEATS_PER_EVENT} seats`,
        'SEAT_LIMIT_EXCEEDED',
      );
    }

    return this.events.addSeats(id, seats);
  }

  /** Deletes an event, unless people still hold confirmed bookings for it. */
  async delete(id: string): Promise<void> {
    await this.getExisting(id);

    if (await this.events.hasConfirmedBookings(id)) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'This event has confirmed bookings and cannot be deleted',
      );
    }

    await this.events.delete(id);
  }

  /**
   * Lists upcoming events, optionally filtered. The plain list and the search endpoint
   * both use this, so an event that has already started never shows up in either.
   */
  async findUpcoming(
    filters: EventFilters = {},
    paging: Paging = { page: 1, pageSize: DEFAULT_PAGE_SIZE },
  ): Promise<EventPage> {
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

    return this.events.search({ ...filters, ...paging, upcomingAfter: this.clock.now() });
  }

  /** Counts of the upcoming events, for the admin's overview. */
  async getSummary(): Promise<EventSummary> {
    return this.events.summarizeUpcoming(this.clock.now(), ALMOST_FULL_SEATS);
  }

  /** One event by id. Events that have already started are returned too, so their page can say so. */
  async getById(id: string): Promise<Event> {
    return this.getExisting(id);
  }

  private async getExisting(id: string): Promise<Event> {
    const event = await this.events.findById(id);

    if (!event) {
      throw new NotFoundError('Event not found');
    }

    return event;
  }
}
