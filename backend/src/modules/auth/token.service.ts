import jwt, { SignOptions } from 'jsonwebtoken';
import { UnauthenticatedError } from '../../errors/appError';
import { Role } from './user.repository';

export interface TokenPayload {
  userId: string;
  role: Role;
}

const ALGORITHM = 'HS256';

/** Lets the rest of the app issue and check tokens without knowing they are JWTs. */
export interface TokenService {
  issue(payload: TokenPayload): string;
  verify(token: string): TokenPayload;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  issue({ userId, role }: TokenPayload): string {
    // The library types expiresIn as a template-literal union; our value comes from env as a plain string.
    const options: SignOptions = {
      algorithm: ALGORITHM,
      subject: userId,
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign({ role }, this.secret, options);
  }

  /** Malformed, expired and wrongly signed tokens all end up as the same 401. */
  verify(token: string): TokenPayload {
    try {
      // Only the algorithm we sign with is accepted, never one chosen by the token's own header.
      const payload = jwt.verify(token, this.secret, { algorithms: [ALGORITHM] }) as jwt.JwtPayload;
      return { userId: payload.sub as string, role: payload.role };
    } catch {
      throw new UnauthenticatedError('Invalid or expired token');
    }
  }
}
