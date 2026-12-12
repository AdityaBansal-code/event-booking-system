import { RequestHandler, Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody, validateQuery } from '../../middleware/validate';
import { EventController } from './event.controller';
import {
  addSeatsSchema,
  createEventSchema,
  pagingSchema,
  searchEventsSchema,
  updateEventSchema,
} from './event.schemas';
import { EventService } from './event.service';

export function createEventRouter(eventService: EventService, authenticate: RequestHandler): Router {
  const controller = new EventController(eventService);
  const router = Router();

  router.use(authenticate);

  router.get('/', validateQuery(pagingSchema), controller.listUpcoming);
  router.get('/search', validateQuery(searchEventsSchema), controller.search);
  router.get('/summary', requireAdmin, controller.getSummary);
  router.get('/:id', controller.getById);
  router.post('/', requireAdmin, validateBody(createEventSchema), controller.create);
  router.put('/:id', requireAdmin, validateBody(updateEventSchema), controller.update);
  router.post('/:id/add-seats', requireAdmin, validateBody(addSeatsSchema), controller.addSeats);
  router.delete('/:id', requireAdmin, controller.delete);

  return router;
}
