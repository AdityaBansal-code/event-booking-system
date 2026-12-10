import { RequestHandler, Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody } from '../../middleware/validate';
import { EventController } from './event.controller';
import { createEventSchema } from './event.schemas';
import { EventService } from './event.service';

export function createEventRouter(eventService: EventService, authenticate: RequestHandler): Router {
  const controller = new EventController(eventService);
  const router = Router();

  router.use(authenticate);

  router.post('/', requireAdmin, validateBody(createEventSchema), controller.create);

  return router;
}
