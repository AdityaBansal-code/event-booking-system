import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadEnv } from './config/env';
import { systemClock } from './domain/clock';
import { AuthService } from './modules/auth/auth.service';
import { JwtTokenService } from './modules/auth/token.service';
import { PrismaUserRepository } from './modules/auth/user.repository';
import { PrismaBookingRepository } from './modules/bookings/booking.repository';
import { BookingService } from './modules/bookings/booking.service';
import { PrismaEventRepository } from './modules/events/event.repository';
import { EventService } from './modules/events/event.service';

const env = loadEnv(process.env);

const prisma = new PrismaClient();
const tokens = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
const authService = new AuthService(new PrismaUserRepository(prisma), tokens);
const eventRepository = new PrismaEventRepository(prisma);
const eventService = new EventService(eventRepository, systemClock);
const bookingService = new BookingService(eventRepository, new PrismaBookingRepository(prisma), systemClock);

// 10 failed logins per address every 15 minutes: plenty for a typo, far too few to guess a password.
const loginRateLimit = { windowMs: 15 * 60 * 1000, limit: 10 };

createApp({
  authService,
  eventService,
  bookingService,
  tokens,
  allowedOrigins: env.CORS_ORIGINS,
  loginRateLimit,
  trustProxyHops: env.TRUST_PROXY_HOPS,
}).listen(env.PORT, () => {
  console.log(`API listening on port ${env.PORT}`);
});
