import { RequestHandler } from 'express';
import { ZodError, ZodType } from 'zod';
import { ValidationError } from '../errors/appError';

function describeIssues(error: ZodError): string {
  return error.issues.map((issue) => issue.message).join('; ');
}

/**
 * Parses the query string and leaves the result in response.locals.query.
 * Express 5 makes request.query read-only, so it cannot be replaced like the body.
 */
export function validateQuery(schema: ZodType): RequestHandler {
  return (request, response, next) => {
    const result = schema.safeParse(request.query);

    if (!result.success) {
      throw new ValidationError(describeIssues(result.error));
    }

    response.locals.query = result.data;
    next();
  };
}

/** Replaces the request body with the parsed result, so unknown fields (like a sent role) are dropped. */
export function validateBody(schema: ZodType): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);

    if (!result.success) {
      throw new ValidationError(describeIssues(result.error));
    }

    request.body = result.data;
    next();
  };
}
