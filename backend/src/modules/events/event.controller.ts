import { Request, Response } from 'express';
import { NewEvent } from './event.repository';
import { EventService } from './event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input: NewEvent = request.body;
    const event = await this.eventService.create(input);

    response.status(201).json(event);
  };
}
