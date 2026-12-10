import { randomUUID } from 'crypto';
import { Event, EventRepository, NewEvent } from '../../src/modules/events/event.repository';

/** Fake repository so event rules can be unit-tested without a database. */
export class InMemoryEventRepository implements EventRepository {
  readonly events: Event[] = [];

  async findByCode(eventCode: string): Promise<Event | null> {
    return this.events.find((event) => event.eventCode === eventCode) ?? null;
  }

  async create(newEvent: NewEvent): Promise<Event> {
    const event: Event = { id: randomUUID(), ...newEvent };
    this.events.push(event);
    return event;
  }
}
