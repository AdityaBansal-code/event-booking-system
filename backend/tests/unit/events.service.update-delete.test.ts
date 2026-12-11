import { ConflictError, NotFoundError, ValidationError } from '../../src/errors/appError';
import { EventService } from '../../src/modules/events/event.service';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');

function createService() {
  const events = new InMemoryEventRepository();
  const service = new EventService(events, { now: () => NOW });
  return { events, service };
}

const rockNight = {
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT' as const,
  dateTime: new Date('2026-09-01T18:00:00Z'),
  ticketPrice: 500,
  seatsAvailable: 100,
};

describe('EventService.update', () => {
  it('changes only the fields it is given and returns the updated event', async () => {
    const { service } = createService();
    const event = await service.create(rockNight);

    const updated = await service.update(event.id, { name: 'Rock Night Reloaded', ticketPrice: 650 });

    expect(updated).toEqual({ ...event, name: 'Rock Night Reloaded', ticketPrice: 650 });
  });

  it('never touches seatsAvailable', async () => {
    const { service } = createService();
    const event = await service.create(rockNight);

    const updated = await service.update(event.id, { venue: 'Town Hall' });

    expect(updated.seatsAvailable).toBe(100);
  });

  it.each([
    ['its own code', 'ROCK-1'],
    ['its own code in a different letter case', 'rock-1'],
  ])('does not treat %s as a duplicate', async (_description, eventCode) => {
    const { service } = createService();
    const event = await service.create(rockNight);

    const updated = await service.update(event.id, { eventCode });

    expect(updated.eventCode).toBe('ROCK-1');
  });

  it('stores a new event code trimmed and upper-case', async () => {
    const { service } = createService();
    const event = await service.create(rockNight);

    const updated = await service.update(event.id, { eventCode: '  jazz-9 ' });

    expect(updated.eventCode).toBe('JAZZ-9');
  });

  it('rejects the code of a different event and leaves the event unchanged', async () => {
    const { service, events } = createService();
    const event = await service.create(rockNight);
    await service.create({ ...rockNight, eventCode: 'JAZZ-1' });

    const attempt = service.update(event.id, { eventCode: 'jazz-1', name: 'Should not be saved' });

    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({ code: 'DUPLICATE_EVENT_CODE' });
    expect(events.events.find((stored) => stored.id === event.id)?.name).toBe('Rock Night');
  });

  it('rejects moving the event into the past', async () => {
    const { service } = createService();
    const event = await service.create(rockNight);

    const attempt = service.update(event.id, { dateTime: new Date('2026-05-01T10:00:00Z') });

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
  });

  it('answers NOT_FOUND for an event that does not exist', async () => {
    const { service } = createService();

    const attempt = service.update('missing-id', { name: 'Anything' });

    await expect(attempt).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('EventService.delete', () => {
  it('removes an event that has no confirmed bookings', async () => {
    const { service, events } = createService();
    const event = await service.create(rockNight);

    await service.delete(event.id);

    expect(events.events).toHaveLength(0);
  });

  it('refuses to delete an event with confirmed bookings and keeps it', async () => {
    const { service, events } = createService();
    const event = await service.create(rockNight);
    events.eventIdsWithConfirmedBookings.add(event.id);

    const attempt = service.delete(event.id);

    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({ code: 'EVENT_HAS_BOOKINGS' });
    expect(events.events).toHaveLength(1);
  });

  it('answers NOT_FOUND for an event that does not exist', async () => {
    const { service } = createService();

    await expect(service.delete('missing-id')).rejects.toBeInstanceOf(NotFoundError);
  });
});
