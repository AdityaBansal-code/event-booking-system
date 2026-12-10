import jwt, { SignOptions } from 'jsonwebtoken';
import { Role } from './user.repository';

export interface TokenPayload {
  userId: string;
  role: Role;
}

/** Lets AuthService issue tokens without knowing they are JWTs. */
export interface TokenService {
  issue(payload: TokenPayload): string;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: SignOptions['expiresIn'],
  ) {}

  issue({ userId, role }: TokenPayload): string {
    return jwt.sign({ role }, this.secret, { subject: userId, expiresIn: this.expiresIn });
  }
}
