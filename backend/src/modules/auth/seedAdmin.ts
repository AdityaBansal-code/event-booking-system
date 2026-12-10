import bcrypt from 'bcrypt';
import { UserRepository } from './user.repository';

const DEFAULT_HASH_COST = 10;
const ADMIN_NAME = 'Administrator';

export interface AdminCredentials {
  email: string;
  password: string;
}

/**
 * Creates the one ADMIN account. Registration can only make USERs, so this is the
 * only way to get an admin. Running it again is harmless: an existing admin is kept.
 */
export async function seedAdmin(
  users: UserRepository,
  credentials: AdminCredentials,
  hashCost = DEFAULT_HASH_COST,
): Promise<void> {
  const email = credentials.email.trim().toLowerCase();

  if (await users.findByEmail(email)) {
    return;
  }

  const passwordHash = await bcrypt.hash(credentials.password, hashCost);
  await users.create({ name: ADMIN_NAME, email, passwordHash, role: 'ADMIN' });
}
