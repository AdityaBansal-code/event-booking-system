import { ConflictError, ValidationError } from '../../src/errors/appError';
import { EventService } from '../../src/modules/events/event.service';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');

function createService() {
  const events = new InMemoryEventRepository();
  const service = new EventService(events, { now: () => NOW });
  return { events, service };
}

const validEvent = {
  eventCode: 'rock-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT' as const,
  dateTime: new Date('2026-09-01T18:00:00Z'),
  ticketPrice: 499,
  seatsAvailable: 100,
};

describe('EventService.create', () => {
  it('stores the event with a trimmed, upper-case event code', async () => {
    const { service } = createService();

    const event = await service.create({ ...validEvent, eventCode: '  rock-2027 ' });

    expect(event).toEqual({ id: expect.any(String), ...validEvent, eventCode: 'ROCK-2027' });
  });

  it.each([
    ['in the past', new Date('2026-05-31T10:00:00Z')],
    ['exactly now', NOW],
  ])('rejects an event dated %s and stores nothing', async (_description, dateTime) => {
    const { events, service } = createService();

    const attempt = service.create({ ...validEvent, dateTime });

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
    expect(events.events).toHaveLength(0);
  });

  it.each([
    ['the same event code', 'ROCK-2027'],
    ['the same event code in a different letter case', 'Rock-2027'],
  ])('rejects %s with DUPLICATE_EVENT_CODE', async (_description, eventCode) => {
    const { service } = createService();
    await service.create(validEvent);

    const duplicate = service.create({ ...validEvent, eventCode });

    await expect(duplicate).rejects.toBeInstanceOf(ConflictError);
    await expect(duplicate).rejects.toMatchObject({ code: 'DUPLICATE_EVENT_CODE' });
  });
});
