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

export function insertUser(overrides: Partial<Prisma.UserUncheckedCreateInput> = {}) {
  sequence += 1;
  return prisma.user.create({
    data: {
      name: 'Test User',
      email: `user-${sequence}@example.com`,
      passwordHash: 'not-a-real-hash',
      ...overrides,
    },
  });
}

export function insertBooking(
  overrides: Pick<Prisma.BookingUncheckedCreateInput, 'userId' | 'eventId'> &
    Partial<Prisma.BookingUncheckedCreateInput>,
) {
  return prisma.booking.create({
    data: { tickets: 2, unitPrice: 500, totalPrice: 1000, ...overrides },
  });
}
