import { Request, Response } from 'express';
import { EventChanges, EventFilters, NewEvent, Paging } from './event.repository';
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

  listUpcoming = async (_request: Request, response: Response): Promise<void> => {
    await this.respondWithPage(response);
  };

  search = async (_request: Request, response: Response): Promise<void> => {
    await this.respondWithPage(response);
  };

  getSummary = async (_request: Request, response: Response): Promise<void> => {
    response.json(await this.eventService.getSummary());
  };

  getById = async (request: Request<EventIdParams>, response: Response): Promise<void> => {
    response.json(await this.eventService.getById(request.params.id));
  };

  /** The body stays a plain array; the count of all matches travels in a header. */
  private async respondWithPage(response: Response): Promise<void> {
    const { page, pageSize, ...filters }: EventFilters & Paging = response.locals.query;
    const { events, total } = await this.eventService.findUpcoming(filters, { page, pageSize });

    response.set('X-Total-Count', String(total)).json(events);
  }
}
