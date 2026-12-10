import { RequestHandler } from 'express';
import { UnauthenticatedError } from '../errors/appError';
import { TokenService } from '../modules/auth/token.service';
import { Role } from '../modules/auth/user.repository';

export interface AuthenticatedUser {
  id: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const BEARER_PREFIX = 'Bearer ';

/** Requires a valid Bearer token and makes the caller's id and role available as request.user. */
export function createAuthenticate(tokens: TokenService): RequestHandler {
  return (request, _response, next) => {
    const header = request.headers.authorization;

    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new UnauthenticatedError('Authentication required');
    }

    const { userId, role } = tokens.verify(header.slice(BEARER_PREFIX.length));
    request.user = { id: userId, role };
    next();
  };
}
