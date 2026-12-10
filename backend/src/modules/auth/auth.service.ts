import bcrypt from 'bcrypt';
import { ConflictError } from '../../errors/appError';
import { Role, UserRepository } from './user.repository';

const DEFAULT_HASH_COST = 10;

export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
}

/** What the API may show about a user: never the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hashCost = DEFAULT_HASH_COST,
  ) {}

  /**
   * Registers a new account. The role is never taken from the input: every
   * self-registered user is a USER, and the only ADMIN is created by the seed script.
   */
  async register(input: RegistrationInput): Promise<PublicUser> {
    const email = input.email.trim().toLowerCase();

    if (await this.users.findByEmail(email)) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, this.hashCost);
    const user = await this.users.create({ name: input.name, email, passwordHash });

    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }
}
