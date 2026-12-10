import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

function assertLocalTestDatabase(): void {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  const isLocal = ['@localhost:', '@127.0.0.1:'].some((host) => databaseUrl.includes(host));

  if (!isLocal) {
    throw new Error('resetDatabase only runs against the local test database');
  }
}

/** Empties every table so each integration test starts from a known state. */
export async function resetDatabase(): Promise<void> {
  assertLocalTestDatabase();

  // CASCADE clears bookings along with their users and events in one statement.
  await prisma.$executeRaw`TRUNCATE TABLE "Booking", "Event", "User" CASCADE`;
}
