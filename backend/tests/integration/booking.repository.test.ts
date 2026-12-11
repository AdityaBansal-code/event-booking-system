import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository';
import { prisma, resetDatabase } from '../helpers/database';
import { insertEvent, insertUser } from '../helpers/factories';

const repository = new PrismaBookingRepository(prisma);
const BOOKED_AT = new Date('2026-06-01T10:15:30.123Z');

describe('PrismaBookingRepository.createIfSeatsAvailable', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('stores the booking exactly as given and returns it', async () => {
    const user = await insertUser();
    const event = await insertEvent({ seatsAvailable: 10 });

    const booking = await repository.createIfSeatsAvailable({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 33.33,
      totalPrice: 99.99,
      bookedAt: BOOKED_AT,
    });

    expect(booking).toEqual({
      id: expect.any(String),
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 33.33,
      totalPrice: 99.99,
      status: 'CONFIRMED',
      bookedAt: BOOKED_AT,
      cancelledAt: null,
    });
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking!.id } });
    expect(stored.bookedAt).toEqual(BOOKED_AT);
    expect(stored.unitPrice.toString()).toBe('33.33');
    expect(stored.totalPrice.toString()).toBe('99.99');
  });

  it('takes the tickets off the available seats in the same step', async () => {
    const user = await insertUser();
    const event = await insertEvent({ seatsAvailable: 10 });

    await repository.createIfSeatsAvailable({
      userId: user.id,
      eventId: event.id,
      tickets: 4,
      unitPrice: 500,
      totalPrice: 2000,
      bookedAt: BOOKED_AT,
    });

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(6);
  });

  it('returns null and changes nothing when there are not enough seats', async () => {
    const user = await insertUser();
    const event = await insertEvent({ seatsAvailable: 2 });

    const booking = await repository.createIfSeatsAvailable({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: 500,
      totalPrice: 1500,
      bookedAt: BOOKED_AT,
    });

    expect(booking).toBeNull();
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).seatsAvailable).toBe(2);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns null for an event that does not exist, creating nothing', async () => {
    const user = await insertUser();

    const booking = await repository.createIfSeatsAvailable({
      userId: user.id,
      eventId: '00000000-0000-4000-8000-000000000000',
      tickets: 1,
      unitPrice: 500,
      totalPrice: 500,
      bookedAt: BOOKED_AT,
    });

    expect(booking).toBeNull();
    expect(await prisma.booking.count()).toBe(0);
  });
});
