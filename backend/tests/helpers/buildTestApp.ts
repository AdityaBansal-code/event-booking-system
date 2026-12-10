import { createApp } from '../../src/app';
import { AuthService } from '../../src/modules/auth/auth.service';
import { JwtTokenService } from '../../src/modules/auth/token.service';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository';
import { prisma } from './database';

const FAST_HASH_COST = 4;
export const TEST_JWT_SECRET = 'integration-test-secret';

/** The real app wired to the test database, as the integration tests need it. */
export function buildTestApp() {
  const tokens = new JwtTokenService(TEST_JWT_SECRET, '1h');
  const authService = new AuthService(new PrismaUserRepository(prisma), tokens, FAST_HASH_COST);
  return createApp({ authService });
}
