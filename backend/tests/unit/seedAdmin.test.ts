import bcrypt from 'bcrypt';
import { seedAdmin } from '../../src/modules/auth/seedAdmin';
import { InMemoryUserRepository } from '../helpers/inMemoryUserRepository';

const FAST_HASH_COST = 4;
const adminCredentials = { email: 'Admin@Example.com', password: 'admin-password' };

describe('seedAdmin', () => {
  it('creates an ADMIN with a hashed password and a normalised email', async () => {
    const users = new InMemoryUserRepository();

    await seedAdmin(users, adminCredentials, FAST_HASH_COST);

    const [admin] = users.users;
    expect(admin.role).toBe('ADMIN');
    expect(admin.email).toBe('admin@example.com');
    expect(admin.passwordHash).not.toBe(adminCredentials.password);
    expect(await bcrypt.compare(adminCredentials.password, admin.passwordHash)).toBe(true);
  });

  it('is safe to run twice: the second run leaves a single admin', async () => {
    const users = new InMemoryUserRepository();

    await seedAdmin(users, adminCredentials, FAST_HASH_COST);
    await seedAdmin(users, adminCredentials, FAST_HASH_COST);

    expect(users.users).toHaveLength(1);
  });
});
