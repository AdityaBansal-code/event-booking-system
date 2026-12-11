import { RequestHandler } from 'express';
import { NotFoundError } from '../errors/appError';

/** Last route in the chain: without it Express answers unknown URLs with an HTML page. */
export const routeNotFound: RequestHandler = () => {
  throw new NotFoundError('Route not found');
};
