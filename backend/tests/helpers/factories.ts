import { Prisma } from '@prisma/client';
import { prisma } from './database';

let sequence = 0;

/** Inserts an event straight into the test database, with sensible defaults. */
export function insertEvent(overrides: Partial<Prisma.EventUncheckedCreateInput> = {}) {
  sequence += 1;
  return prisma.event.create({
    data: {
      eventCode: `EVENT-${sequence}`,
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: new Date('2099-09-01T18:00:00Z'),
      ticketPrice: 500,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}
