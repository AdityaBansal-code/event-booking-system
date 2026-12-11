import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository';
import { prisma, resetDatabase } from '../helpers/database';
import { insertBooking, insertEvent, insertUser } from '../helpers/factories';

const repository = new PrismaBookingRepository(prisma);
const CANCELLED_AT = new Date('2026-06-01T10:15:30.123Z');
const FUTURE = new Date('2099-09-01T18:00:00Z');

async function seatsLeft(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

async function setup(options: { eventDate?: Date; status?: 'CONFIRMED' | 'CANCELLED'; seats?: number } = {}) {
  const owner = await insertUser();
  const event = await insertEvent({ dateTime: options.eventDate ?? FUTURE, seatsAvailable: options.seats ?? 7 });
  const booking = await insertBooking({
    userId: owner.id,
    eventId: event.id,
    tickets: 3,
    unitPrice: '33.33',
    totalPrice: '99.99',
    status: options.status ?? 'CONFIRMED',
  });
  return { owner, event, booking };
}

describe('PrismaBookingRepository.cancelIfConfirmed', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('cancels the booking, stamps the exact time, returns the seats and keeps the price', async () => {
    const { owner, event, booking } = await setup();

    const cancelled = await repository.cancelIfConfirmed({
      bookingId: booking.id,
      userId: owner.id,
      cancelledAt: CANCELLED_AT,
    });

    expect(cancelled).toEqual({
      id: booking.id,
      userId: owner.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 33.33,
      totalPrice: 99.99,
      status: 'CANCELLED',
      bookedAt: booking.bookedAt,
      cancelledAt: CANCELLED_AT,
    });
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe('CANCELLED');
    expect(stored.cancelledAt).toEqual(CANCELLED_AT);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('does nothing for a different user', async () => {
    const { event, booking } = await setup();
    const stranger = await insertUser();

    const cancelled = await repository.cancelIfConfirmed({
      bookingId: booking.id,
      userId: stranger.id,
      cancelledAt: CANCELLED_AT,
    });

    expect(cancelled).toBeNull();
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('does nothing for a booking that is already cancelled, so seats never come back twice', async () => {
    const { owner, event, booking } = await setup({ status: 'CANCELLED', seats: 10 });

    const cancelled = await repository.cancelIfConfirmed({
      bookingId: booking.id,
      userId: owner.id,
      cancelledAt: CANCELLED_AT,
    });

    expect(cancelled).toBeNull();
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it.each([
    ['already started', new Date('2026-05-31T10:00:00Z')],
    ['starting at exactly the cancellation time', CANCELLED_AT],
  ])('does nothing when the event is %s', async (_description, eventDate) => {
    const { owner, event, booking } = await setup({ eventDate });

    const cancelled = await repository.cancelIfConfirmed({
      bookingId: booking.id,
      userId: owner.id,
      cancelledAt: CANCELLED_AT,
    });

    expect(cancelled).toBeNull();
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('does nothing for a booking that does not exist', async () => {
    const owner = await insertUser();

    const cancelled = await repository.cancelIfConfirmed({
      bookingId: '00000000-0000-4000-8000-000000000000',
      userId: owner.id,
      cancelledAt: CANCELLED_AT,
    });

    expect(cancelled).toBeNull();
  });

  it('lets exactly one of many simultaneous cancellations win, returning the seats once', async () => {
    const { owner, event, booking } = await setup();

    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        repository.cancelIfConfirmed({ bookingId: booking.id, userId: owner.id, cancelledAt: CANCELLED_AT }),
      ),
    );

    expect(results.filter((result) => result !== null)).toHaveLength(1);
    expect(await seatsLeft(event.id)).toBe(10);
  });
});

describe('PrismaBookingRepository.findById', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns the booking together with a summary of its event', async () => {
    const { owner, event, booking } = await setup();

    const found = await repository.findById(booking.id);

    expect(found).toMatchObject({
      id: booking.id,
      userId: owner.id,
      status: 'CONFIRMED',
      event: { id: event.id, dateTime: FUTURE },
    });
  });

  it('returns null for an unknown id', async () => {
    expect(await repository.findById('00000000-0000-4000-8000-000000000000')).toBeNull();
  });
});
