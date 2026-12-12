import cors from 'cors';
import express from 'express';
import { createAuthenticate } from './middleware/authenticate';
import { errorHandler } from './middleware/errorHandler';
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
}

/** Builds the app from its dependencies, so tests can wire real or fake ones without opening a port. */
export function createApp(dependencies: AppDependencies) {
  const app = express();
  const authenticate = createAuthenticate(dependencies.tokens);

  if (dependencies.allowedOrigins?.length) {
    app.use(cors({ origin: dependencies.allowedOrigins, exposedHeaders: ['X-Total-Count'] }));
  }

  app.use(express.json());

  app.get('/health', (_request, response) => {
    response.sendStatus(200);
  });

  app.use('/api/auth', createAuthRouter(dependencies.authService));
  app.use('/api/events', createEventRouter(dependencies.eventService, authenticate));
  app.use('/api', createBookingRouter(dependencies.bookingService, authenticate));

  app.use(routeNotFound);
  app.use(errorHandler);

  return app;
}
