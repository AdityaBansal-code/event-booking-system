import { prisma } from '../helpers/database';

describe('database indexes', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function indexedColumns(table: string): Promise<string[]> {
    const rows = await prisma.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ${table}
    `;
    return rows.map((row) => row.indexdef);
  }

  // Deleting an event and cancelling look bookings up by event; without this index each lookup
  // scans every booking ever made.
  it('indexes bookings by event', async () => {
    const definitions = await indexedColumns('Booking');

    expect(definitions.some((definition) => definition.includes('("eventId")'))).toBe(true);
  });

  it('indexes bookings by user', async () => {
    const definitions = await indexedColumns('Booking');

    expect(definitions.some((definition) => definition.includes('("userId")'))).toBe(true);
  });
});

describe('database constraints', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  // The service already refuses a booking for fewer than 1 ticket; the database is the last line of defence
  // if some other code path, script or manual fix ever writes a booking directly.
  it('refuses a booking for fewer than one ticket', async () => {
    const constraints = await prisma.$queryRaw<{ definition: string }[]>`
      SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
      WHERE conrelid = '"Booking"'::regclass AND contype = 'c'
    `;

    expect(constraints.some((constraint) => /tickets.*>=\s*1/.test(constraint.definition))).toBe(true);
  });
});
