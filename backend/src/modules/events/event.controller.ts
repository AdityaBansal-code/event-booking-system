import { Request, Response } from 'express';
import { EventFilters, NewEvent } from './event.repository';
import { EventService } from './event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input: NewEvent = request.body;
    const event = await this.eventService.create(input);

    response.status(201).json(event);
  };

  listUpcoming = async (_request: Request, response: Response): Promise<void> => {
    response.json(await this.eventService.findUpcoming());
  };

  search = async (_request: Request, response: Response): Promise<void> => {
    const filters: EventFilters = response.locals.query;

    response.json(await this.eventService.findUpcoming(filters));
  };
}
