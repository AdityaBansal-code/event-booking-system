import { randomUUID } from 'crypto';
import { NewUser, User, UserRepository } from '../../src/modules/auth/user.repository';

/** Fake repository so service rules can be unit-tested without a database. */
export class InMemoryUserRepository implements UserRepository {
  readonly users: User[] = [];

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }

  async create(newUser: NewUser): Promise<User> {
    const user: User = { id: randomUUID(), role: 'USER', createdAt: new Date(), ...newUser };
    this.users.push(user);
    return user;
  }
}
