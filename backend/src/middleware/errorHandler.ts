import { Prisma } from '@prisma/client';
import { ErrorRequestHandler, Response } from 'express';
import { AppError } from '../errors/appError';

// P2024: no free connection in the pool in time. P2028: a transaction could not start in time.
// Both mean "the database is saturated right now", not "the request was wrong".
const OVERLOAD_CODES = ['P2024', 'P2028'];

function isDatabaseOverloaded(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && OVERLOAD_CODES.includes(error.code);
}

/** express.json() tags its failures with a `type`; this tells them apart from our own bugs. */
function bodyParserFailure(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'type' in error ? String(error.type) : undefined;
}

function sendError(response: Response, status: number, code: string, message: string): void {
  response.status(status).json({ error: { code, message } });
}

/** The one place errors become HTTP responses, so every error has the same shape. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AppError) {
    sendError(response, error.statusCode, error.code, error.message);
    return;
  }

  // The parser's own messages describe internals ("Unexpected token b in JSON"), so they are not forwarded.
  if (bodyParserFailure(error) === 'entity.parse.failed') {
    sendError(response, 400, 'INVALID_JSON', 'The request body is not valid JSON');
    return;
  }

  if (bodyParserFailure(error) === 'entity.too.large') {
    sendError(response, 413, 'PAYLOAD_TOO_LARGE', 'The request body is too large');
    return;
  }

  if (isDatabaseOverloaded(error)) {
    // Not logged: during a flash sale this can happen thousands of times a second.
    response.set('Retry-After', '1');
    sendError(
      response,
      503,
      'TEMPORARILY_BUSY',
      'Too many people are using the service right now, please try again in a moment',
    );
    return;
  }

  // Unknown errors are logged but never leaked to the client.
  console.error(error);
  sendError(response, 500, 'INTERNAL_ERROR', 'Something went wrong');
};
