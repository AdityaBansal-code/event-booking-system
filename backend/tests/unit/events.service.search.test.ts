import { ValidationError } from '../../src/errors/appError';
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
    ).resolves.toEqual([]);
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
