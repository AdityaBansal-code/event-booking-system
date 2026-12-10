import { JwtTokenService } from '../../src/modules/auth/token.service';
import { Role } from '../../src/modules/auth/user.repository';
import { TEST_JWT_SECRET } from './buildTestApp';

/** A valid Authorization header for a user with the given role, without going through login. */
export function bearerFor(role: Role, userId = 'test-user-id'): string {
  const token = new JwtTokenService(TEST_JWT_SECRET, '1h').issue({ userId, role });
  return `Bearer ${token}`;
}
