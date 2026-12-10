import { createApp } from '../../src/app';
import { AuthService } from '../../src/modules/auth/auth.service';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository';
import { prisma } from './database';

const FAST_HASH_COST = 4;

/** The real app wired to the test database, as the integration tests need it. */
export function buildTestApp() {
  const authService = new AuthService(new PrismaUserRepository(prisma), FAST_HASH_COST);
  return createApp({ authService });
}
