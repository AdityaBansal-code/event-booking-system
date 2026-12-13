import { AppDependencies, createApp } from '../../src/app';
import { systemClock } from '../../src/domain/clock';
import { AuthService } from '../../src/modules/auth/auth.service';
import { JwtTokenService } from '../../src/modules/auth/token.service';
import { PrismaUserRepository } from '../../src/modules/auth/user.repository';
import { PrismaBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { PrismaEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { prisma } from './database';

const FAST_HASH_COST = 4;
export const TEST_JWT_SECRET = 'integration-test-secret';

/** The real app wired to the test database, as the integration tests need it. */
export function buildTestApp(options: Pick<AppDependencies, 'allowedOrigins' | 'loginRateLimit' | 'trustProxyHops'> = {}) {
  const tokens = new JwtTokenService(TEST_JWT_SECRET, '1h');
  const authService = new AuthService(new PrismaUserRepository(prisma), tokens, FAST_HASH_COST);
  const eventRepository = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepository, systemClock);
  const bookingService = new BookingService(eventRepository, new PrismaBookingRepository(prisma), systemClock);
  return createApp({ authService, eventService, bookingService, tokens, ...options });
}
