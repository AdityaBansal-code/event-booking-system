import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createAuthenticate } from './middleware/authenticate';
import { errorHandler } from './middleware/errorHandler';
import { createLoginRateLimit } from './middleware/loginRateLimit';
import { routeNotFound } from './middleware/notFound';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { TokenService } from './modules/auth/token.service';
import { createBookingRouter } from './modules/bookings/booking.routes';
import { BookingService } from './modules/bookings/booking.service';
import { createEventRouter } from './modules/events/event.routes';
import { EventService } from './modules/events/event.service';

export interface AppDependencies {
  authService: AuthService;
  eventService: EventService;
  bookingService: BookingService;
  tokens: TokenService;
  /** Browser origins allowed to call the API. Empty means same-origin only (no CORS headers are sent). */
  allowedOrigins?: string[];
  /** Failed logins allowed per address in each window. Left out, logins are not limited (as in most tests). */
  loginRateLimit?: { windowMs: number; limit: number };
  /** Proxies in front of the app (Render has one), so a visitor's own address is read from X-Forwarded-For. */
  trustProxyHops?: number;
}

/** Builds the app from its dependencies, so tests can wire real or fake ones without opening a port. */
export function createApp(dependencies: AppDependencies) {
  const app = express();
  const authenticate = createAuthenticate(dependencies.tokens);
  // Trust only the stated number of proxies: trusting more would let a visitor fake their address.
  app.set('trust proxy', dependencies.trustProxyHops ?? 0);
  // First, so every response carries the headers, errors and CORS answers included.
  app.use(helmet());

  if (dependencies.allowedOrigins?.length) {
    app.use(cors({ origin: dependencies.allowedOrigins, exposedHeaders: ['X-Total-Count'] }));
  }

  app.use(express.json());

  app.get('/health', (_request, response) => {
    response.sendStatus(200);
  });

  const loginLimit = dependencies.loginRateLimit && createLoginRateLimit(dependencies.loginRateLimit);
  app.use('/api/auth', createAuthRouter(dependencies.authService, loginLimit));
  app.use('/api/events', createEventRouter(dependencies.eventService, authenticate));
  app.use('/api', createBookingRouter(dependencies.bookingService, authenticate));

  app.use(routeNotFound);
  app.use(errorHandler);

  return app;
}
