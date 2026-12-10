import { ErrorRequestHandler } from 'express';
import { AppError } from '../errors/appError';

/** The one place errors become HTTP responses, so every error has the same shape. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
    return;
  }

  // Unknown errors are logged but never leaked to the client.
  console.error(error);
  response
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
