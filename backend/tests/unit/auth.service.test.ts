import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthenticatedError } from '../../src/errors/appError';
import { AuthService } from '../../src/modules/auth/auth.service';
import { JwtTokenService } from '../../src/modules/auth/token.service';
import { InMemoryUserRepository } from '../helpers/inMemoryUserRepository';

const FAST_HASH_COST = 4;
const JWT_SECRET = 'unit-test-secret';

function createService() {
  const users = new InMemoryUserRepository();
  const tokens = new JwtTokenService(JWT_SECRET, '1h');
  const service = new AuthService(users, tokens, FAST_HASH_COST);
  return { users, service };
}

const validRegistration = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  password: 'correct-horse',
};

describe('AuthService.register', () => {
  it('returns the new user as a USER without exposing the password hash', async () => {
    const { service } = createService();

    const user = await service.register(validRegistration);

    expect(user).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'USER',
    });
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    const { users, service } = createService();

    await service.register(validRegistration);

    const [stored] = users.users;
    expect(stored.passwordHash).not.toBe(validRegistration.password);
    expect(await bcrypt.compare(validRegistration.password, stored.passwordHash)).toBe(true);
  });

  it('trims and lower-cases the email before storing it', async () => {
    const { service } = createService();

    const user = await service.register({ ...validRegistration, email: '  Asha@Example.COM ' });

    expect(user.email).toBe('asha@example.com');
  });

  it('rejects an email that is already registered, ignoring letter case', async () => {
    const { service } = createService();
    await service.register(validRegistration);

    const duplicate = service.register({ ...validRegistration, email: 'ASHA@example.com' });

    await expect(duplicate).rejects.toBeInstanceOf(ConflictError);
    await expect(duplicate).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
  });
});

describe('AuthService.login', () => {
  async function createServiceWithRegisteredUser() {
    const context = createService();
    const registered = await context.service.register(validRegistration);
    return { ...context, registered };
  }

  it('returns a JWT carrying the user id and role, plus the public user', async () => {
    const { service, registered } = await createServiceWithRegisteredUser();

    const result = await service.login({
      email: validRegistration.email,
      password: validRegistration.password,
    });

    const payload = jwt.verify(result.token, JWT_SECRET) as jwt.JwtPayload;
    expect(payload.sub).toBe(registered.id);
    expect(payload.role).toBe('USER');
    expect(result.user).toEqual(registered);
  });

  it('accepts the email in any letter case', async () => {
    const { service } = await createServiceWithRegisteredUser();

    const result = await service.login({
      email: 'ASHA@Example.com',
      password: validRegistration.password,
    });

    expect(result.user.email).toBe('asha@example.com');
  });

  it('rejects a wrong password', async () => {
    const { service } = await createServiceWithRegisteredUser();

    const attempt = service.login({ email: validRegistration.email, password: 'wrong-password' });

    await expect(attempt).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('gives the same error for an unknown email as for a wrong password', async () => {
    const { service } = await createServiceWithRegisteredUser();

    const wrongPassword = await service
      .login({ email: validRegistration.email, password: 'wrong-password' })
      .catch((error: Error) => error);
    const unknownEmail = await service
      .login({ email: 'nobody@example.com', password: 'wrong-password' })
      .catch((error: Error) => error);

    expect(unknownEmail).toBeInstanceOf(UnauthenticatedError);
    expect(unknownEmail).toMatchObject({ code: 'UNAUTHENTICATED', message: (wrongPassword as Error).message });
  });
});
