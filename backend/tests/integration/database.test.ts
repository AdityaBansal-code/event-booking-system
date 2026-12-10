import { prisma, resetDatabase } from '../helpers/database';

describe('resetDatabase', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('removes all users, events and bookings', async () => {
    const user = await prisma.user.create({
      data: { name: 'Test User', email: 'user@example.com', passwordHash: 'hash' },
    });
    const event = await prisma.event.create({
      data: {
        eventCode: 'ROCK-2030',
        name: 'Rock Night',
        venue: 'Arena',
        category: 'CONCERT',
        dateTime: new Date('2030-01-01T18:00:00Z'),
        ticketPrice: '499.00',
        seatsAvailable: 10,
      },
    });
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        unitPrice: '499.00',
        totalPrice: '998.00',
      },
    });

    await resetDatabase();

    expect(await prisma.booking.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it('refuses to wipe a database that is not the local test one', async () => {
    process.env.DATABASE_URL = 'postgresql://user:password@ep-example.neon.tech/neondb';

    await expect(resetDatabase()).rejects.toThrow('local test database');
  });
});
