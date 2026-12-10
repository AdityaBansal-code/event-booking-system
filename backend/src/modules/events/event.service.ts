import { ConflictError, ValidationError } from '../../errors/appError';
import { Clock } from '../../domain/clock';
import { Event, EventRepository, NewEvent } from './event.repository';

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
}
