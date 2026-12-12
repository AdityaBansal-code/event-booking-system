import { randomUUID } from 'crypto';
import {
  Event,
  EventChanges,
  EventRepository,
  EventPage,
  EventSummary,
  EventSearchCriteria,
  NewEvent,
} from '../../src/modules/events/event.repository';

/** Fake repository so event rules can be unit-tested without a database. */
export class InMemoryEventRepository implements EventRepository {
  readonly events: Event[] = [];
  /** Ids of events that a test has declared to have confirmed bookings. */
  readonly eventIdsWithConfirmedBookings = new Set<string>();
  lastSearchCriteria?: EventSearchCriteria;
  /** Overrides the total a search reports, to test that the service passes it on. */
  nextTotal?: number;
  lastSummaryRequest?: { upcomingAfter: Date; almostFullSeats: number };
  nextSummary: EventSummary = { upcomingEvents: 0, seatsAvailable: 0, almostFull: 0, soldOut: 0 };

  async findByCode(eventCode: string): Promise<Event | null> {
    return this.events.find((event) => event.eventCode === eventCode) ?? null;
  }

  async findById(id: string): Promise<Event | null> {
    return this.events.find((event) => event.id === id) ?? null;
  }

  async create(newEvent: NewEvent): Promise<Event> {
    const event: Event = { id: randomUUID(), ...newEvent };
    this.events.push(event);
    return event;
  }

  async update(id: string, changes: EventChanges): Promise<Event> {
    const event = this.events.find((candidate) => candidate.id === id)!;
    Object.assign(event, changes);
    return event;
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const event = this.events.find((candidate) => candidate.id === id)!;
    event.seatsAvailable += seats;
    return event;
  }

  async hasConfirmedBookings(id: string): Promise<boolean> {
    return this.eventIdsWithConfirmedBookings.has(id);
  }

  async delete(id: string): Promise<void> {
    this.events.splice(this.events.findIndex((event) => event.id === id), 1);
  }

  async summarizeUpcoming(upcomingAfter: Date, almostFullSeats: number): Promise<EventSummary> {
    this.lastSummaryRequest = { upcomingAfter, almostFullSeats };
    return this.nextSummary;
  }

  // Only records what the service asked for; real filtering is covered by the integration tests.
  async search(criteria: EventSearchCriteria): Promise<EventPage> {
    this.lastSearchCriteria = criteria;
    return { events: [...this.events], total: this.nextTotal ?? this.events.length };
  }
}
