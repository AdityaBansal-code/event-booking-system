import { RequestHandler } from 'express';
import { ForbiddenError } from '../errors/appError';

/** Must run after authenticate, which is what sets request.user. */
export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (request.user?.role !== 'ADMIN') {
    throw new ForbiddenError('Admin access required');
  }

  next();
};
