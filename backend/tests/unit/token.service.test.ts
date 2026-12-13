import jwt from 'jsonwebtoken';
import { UnauthenticatedError } from '../../src/errors/appError';
import { JwtTokenService } from '../../src/modules/auth/token.service';

const SECRET = 'a-test-secret';
const service = new JwtTokenService(SECRET, '1h');

describe('JwtTokenService', () => {
  it('issues a token that verifies back to the same user and role', () => {
    const token = service.issue({ userId: 'u1', role: 'ADMIN' });

    expect(service.verify(token)).toEqual({ userId: 'u1', role: 'ADMIN' });
  });

  it('signs with HS256, so the algorithm is the one we chose and not one a token can ask for', () => {
    const token = service.issue({ userId: 'u1', role: 'USER' });

    expect(jwt.decode(token, { complete: true })?.header.alg).toBe('HS256');
  });

  it.each(['HS384', 'HS512'] as const)('refuses a %s token even when it is signed with the right secret', (algorithm) => {
    const token = jwt.sign({ role: 'ADMIN' }, SECRET, { subject: 'u1', algorithm });

    expect(() => service.verify(token)).toThrow(UnauthenticatedError);
  });

  it('refuses a token with no signature at all', () => {
    const header = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url');
    const body = Buffer.from('{"sub":"u1","role":"ADMIN"}').toString('base64url');

    expect(() => service.verify(`${header}.${body}.`)).toThrow(UnauthenticatedError);
  });

  it('refuses a token signed with another secret', () => {
    const token = jwt.sign({ role: 'ADMIN' }, 'another-secret', { subject: 'u1' });

    expect(() => service.verify(token)).toThrow(UnauthenticatedError);
  });
});
