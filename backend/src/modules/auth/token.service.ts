import jwt, { SignOptions } from 'jsonwebtoken';
import { UnauthenticatedError } from '../../errors/appError';
import { Role } from './user.repository';

export interface TokenPayload {
  userId: string;
  role: Role;
}

/** Lets the rest of the app issue and check tokens without knowing they are JWTs. */
export interface TokenService {
  issue(payload: TokenPayload): string;
  verify(token: string): TokenPayload;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: SignOptions['expiresIn'],
  ) {}

  issue({ userId, role }: TokenPayload): string {
    return jwt.sign({ role }, this.secret, { subject: userId, expiresIn: this.expiresIn });
  }

  /** Malformed, expired and wrongly signed tokens all end up as the same 401. */
  verify(token: string): TokenPayload {
    try {
      const payload = jwt.verify(token, this.secret) as jwt.JwtPayload;
      return { userId: payload.sub as string, role: payload.role };
    } catch {
      throw new UnauthenticatedError('Invalid or expired token');
    }
  }
}
