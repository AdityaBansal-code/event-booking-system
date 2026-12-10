import { RequestHandler } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../errors/appError';

/** Replaces the request body with the parsed result, so unknown fields (like a sent role) are dropped. */
export function validateBody(schema: ZodType): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);

    if (!result.success) {
      const message = result.error.issues.map((issue) => issue.message).join('; ');
      throw new ValidationError(message);
    }

    request.body = result.data;
    next();
  };
}
