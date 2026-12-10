import { PrismaClient } from '@prisma/client';

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

/** The role is optional so registration defaults to USER; only the seed script passes ADMIN. */
export type NewUser = Pick<User, 'name' | 'email' | 'passwordHash'> & { role?: Role };

/** The service depends on this interface, so unit tests can swap in a fake. */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  create(newUser: NewUser): Promise<User>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  create(newUser: NewUser): Promise<User> {
    return this.prisma.user.create({ data: newUser });
  }
}
