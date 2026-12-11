import { randomUUID } from 'crypto';
import {
  Event,
  EventRepository,
  EventSearchCriteria,
  NewEvent,
} from '../../src/modules/events/event.repository';

/** Fake repository so event rules can be unit-tested without a database. */
export class InMemoryEventRepository implements EventRepository {
  readonly events: Event[] = [];
  lastSearchCriteria?: EventSearchCriteria;

  async findByCode(eventCode: string): Promise<Event | null> {
    return this.events.find((event) => event.eventCode === eventCode) ?? null;
  }

  async create(newEvent: NewEvent): Promise<Event> {
    const event: Event = { id: randomUUID(), ...newEvent };
    this.events.push(event);
    return event;
  }

  // Only records what the service asked for; real filtering is covered by the integration tests.
  async search(criteria: EventSearchCriteria): Promise<Event[]> {
    this.lastSearchCriteria = criteria;
    return [...this.events];
  }
}
