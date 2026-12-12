import { NotFoundError, ValidationError } from '../../src/errors/appError';
import { EventService } from '../../src/modules/events/event.service';
import { InMemoryEventRepository } from '../helpers/inMemoryEventRepository';

const NOW = new Date('2026-06-01T10:00:00Z');

function createService() {
  const events = new InMemoryEventRepository();
  const service = new EventService(events, { now: () => NOW });
  return { events, service };
}

describe('EventService.findUpcoming', () => {
  it('asks only for events that start after the current time', async () => {
    const { events, service } = createService();

    await service.findUpcoming();

    expect(events.lastSearchCriteria?.upcomingAfter).toEqual(NOW);
  });

  it('passes the filters through to the repository', async () => {
    const { events, service } = createService();
    const filters = { name: 'rock', category: 'CONCERT' as const, minPrice: 10, maxPrice: 50 };

    await service.findUpcoming(filters);

    expect(events.lastSearchCriteria).toMatchObject(filters);
  });

  it('accepts ranges where both ends are equal', async () => {
    const { service } = createService();
    const sameDay = new Date('2026-09-01T18:00:00Z');

    await expect(
      service.findUpcoming({ from: sameDay, to: sameDay, minPrice: 20, maxPrice: 20 }),
    ).resolves.toEqual({ events: [], total: 0 });
  });

  it('asks for the first page of 20 when no paging is given', async () => {
    const { events, service } = createService();

    await service.findUpcoming();

    expect(events.lastSearchCriteria).toMatchObject({ page: 1, pageSize: 20 });
  });

  it('passes the requested page through to the repository', async () => {
    const { events, service } = createService();

    await service.findUpcoming({}, { page: 3, pageSize: 50 });

    expect(events.lastSearchCriteria).toMatchObject({ page: 3, pageSize: 50 });
  });

  it('returns the events and the total from the repository', async () => {
    const { events, service } = createService();
    events.nextTotal = 120;

    const result = await service.findUpcoming();

    expect(result.total).toBe(120);
  });

  it('rejects a date range whose start is after its end', async () => {
    const { service } = createService();

    const attempt = service.findUpcoming({
      from: new Date('2026-09-02T00:00:00Z'),
      to: new Date('2026-09-01T00:00:00Z'),
    });

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a price range whose minimum is above its maximum', async () => {
    const { service } = createService();

    const attempt = service.findUpcoming({ minPrice: 100, maxPrice: 50 });

    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('EventService.getById', () => {
  it('returns the event', async () => {
    const { events, service } = createService();
    const created = await events.create({
      eventCode: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: new Date('2026-09-01T18:00:00Z'),
      ticketPrice: 500,
      seatsAvailable: 10,
    });

    await expect(service.getById(created.id)).resolves.toEqual(created);
  });

  it('throws NotFoundError for an unknown id', async () => {
    const { service } = createService();

    await expect(service.getById('missing')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('EventService.getSummary', () => {
  it('asks only about events that start after the current time, with the almost-full limit', async () => {
    const { events, service } = createService();

    await service.getSummary();

    expect(events.lastSummaryRequest).toEqual({ upcomingAfter: NOW, almostFullSeats: 10 });
  });

  it('returns what the repository counted', async () => {
    const { events, service } = createService();
    events.nextSummary = { upcomingEvents: 7, seatsAvailable: 300, almostFull: 2, soldOut: 1 };

    await expect(service.getSummary()).resolves.toEqual(events.nextSummary);
  });
});
