import bcrypt from 'bcrypt';
import { ConflictError } from '../../src/errors/appError';
import { AuthService } from '../../src/modules/auth/auth.service';
import { InMemoryUserRepository } from '../helpers/inMemoryUserRepository';

const FAST_HASH_COST = 4;

function createService() {
  const users = new InMemoryUserRepository();
  const service = new AuthService(users, FAST_HASH_COST);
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
