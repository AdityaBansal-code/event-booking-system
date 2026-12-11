import { Prisma } from '@prisma/client';
import { ErrorRequestHandler } from 'express';
import { AppError } from '../errors/appError';

// P2024: no free connection in the pool in time. P2028: a transaction could not start in time.
// Both mean "the database is saturated right now", not "the request was wrong".
const OVERLOAD_CODES = ['P2024', 'P2028'];

function isDatabaseOverloaded(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && OVERLOAD_CODES.includes(error.code);
}

/** The one place errors become HTTP responses, so every error has the same shape. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (isDatabaseOverloaded(error)) {
    // Not logged: during a flash sale this can happen thousands of times a second.
    response.status(503).set('Retry-After', '1').json({
      error: {
        code: 'TEMPORARILY_BUSY',
        message: 'Too many people are using the service right now, please try again in a moment',
      },
    });
    return;
  }

  // Unknown errors are logged but never leaked to the client.
  console.error(error);
  response
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
