import { NotFoundError } from '../../src/errors/appError';
import { EventService } from '../../src/modules/events/event.service';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');

async function createContext(seatsAvailable = 10) {
  const events = new InMemoryEventRepository();
  const service = new EventService(events, { now: () => NOW });
  const event = await service.create({
    eventCode: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'CONCERT',
    dateTime: new Date('2026-09-01T18:00:00Z'),
    ticketPrice: 500,
    seatsAvailable,
  });
  return { events, service, event };
}

describe('EventService.addSeats', () => {
  it('adds the seats to what is already available and returns the updated event', async () => {
    const { service, event } = await createContext(10);

    const updated = await service.addSeats(event.id, 50);

    expect(updated.seatsAvailable).toBe(60);
  });

  it('makes a sold-out event bookable again', async () => {
    const { service, event } = await createContext(0);

    const updated = await service.addSeats(event.id, 5);

    expect(updated.seatsAvailable).toBe(5);
  });

  it.each([
    ['zero', 0],
    ['negative', -5],
    ['a fraction', 2.5],
    ['not a number', Number.NaN],
  ])('rejects %s seats with INVALID_SEAT_COUNT and changes nothing', async (_description, seats) => {
    const { service, event, events } = await createContext(10);

    const attempt = service.addSeats(event.id, seats);

    await expect(attempt).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_SEAT_COUNT' });
    expect(events.events[0].seatsAvailable).toBe(10);
  });

  it('answers NOT_FOUND for an event that does not exist', async () => {
    const { service } = await createContext();

    await expect(service.addSeats('missing-id', 5)).rejects.toBeInstanceOf(NotFoundError);
  });
});
