import { Request, Response } from 'express';
import { BookingService } from './booking.service';

interface IdParams {
  id: string;
}

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (request: Request<IdParams>, response: Response): Promise<void> => {
    // authenticate runs before this route, so request.user is always set here.
    const userId = request.user!.id;
    const { tickets } = request.body as { tickets: number };

    const booking = await this.bookingService.book(userId, request.params.id, tickets);

    response.status(201).json(booking);
  };

  cancel = async (request: Request<IdParams>, response: Response): Promise<void> => {
    const cancelled = await this.bookingService.cancel(request.user!.id, request.params.id);

    response.json(cancelled);
  };

  listMine = async (request: Request, response: Response): Promise<void> => {
    response.json(await this.bookingService.listForUser(request.user!.id));
  };
}
