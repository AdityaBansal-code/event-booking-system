import { Request, Response } from 'express';
import { EventChanges, EventFilters, NewEvent } from './event.repository';
import { EventService } from './event.service';

interface EventIdParams {
  id: string;
}

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input: NewEvent = request.body;
    const event = await this.eventService.create(input);

    response.status(201).json(event);
  };

  update = async (request: Request<EventIdParams>, response: Response): Promise<void> => {
    const changes: EventChanges = request.body;

    response.json(await this.eventService.update(request.params.id, changes));
  };

  addSeats = async (request: Request<EventIdParams>, response: Response): Promise<void> => {
    const { seats } = request.body as { seats: number };

    response.json(await this.eventService.addSeats(request.params.id, seats));
  };

  delete = async (request: Request<EventIdParams>, response: Response): Promise<void> => {
    await this.eventService.delete(request.params.id);

    response.sendStatus(204);
  };

  listUpcoming =async (_request: Request, response: Response): Promise<void> => {
    response.json(await this.eventService.findUpcoming());
  };

  search = async (_request: Request, response: Response): Promise<void> => {
    const filters: EventFilters = response.locals.query;

    response.json(await this.eventService.findUpcoming(filters));
  };
}
