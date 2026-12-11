import { RequestHandler, Router } from 'express';
import { validateBody } from '../../middleware/validate';
import { BookingController } from './booking.controller';
import { bookTicketsSchema } from './booking.schemas';
import { BookingService } from './booking.service';

/** Mounted at /api, because booking routes live under both /events/:id and /bookings. */
export function createBookingRouter(bookingService: BookingService, authenticate: RequestHandler): Router {
  const controller = new BookingController(bookingService);
  const router = Router();

  router.post('/events/:id/book', authenticate, validateBody(bookTicketsSchema), controller.book);
  router.get('/bookings/me', authenticate, controller.listMine);
  router.post('/bookings/:id/cancel', authenticate, controller.cancel);

  return router;
}
