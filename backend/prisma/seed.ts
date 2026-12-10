import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../src/modules/auth/seedAdmin';
import { PrismaUserRepository } from '../src/modules/auth/user.repository';

async function main(): Promise<void> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD to seed the admin account');
  }

  const prisma = new PrismaClient();
  try {
    await seedAdmin(new PrismaUserRepository(prisma), { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
