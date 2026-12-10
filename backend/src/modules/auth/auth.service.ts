import bcrypt from 'bcrypt';
import { ConflictError, UnauthenticatedError } from '../../errors/appError';
import { TokenService } from './token.service';
import { Role, User, UserRepository } from './user.repository';

const DEFAULT_HASH_COST = 10;

export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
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

export interface LoginResult {
  token: string;
  user: PublicUser;
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
    private readonly hashCost = DEFAULT_HASH_COST,
  ) {}

  /**
   * Registers a new account. The role is never taken from the input: every
   * self-registered user is a USER, and the only ADMIN is created by the seed script.
   */
  async register(input: RegistrationInput): Promise<PublicUser> {
    const email = normaliseEmail(input.email);

    if (await this.users.findByEmail(email)) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, this.hashCost);
    const user = await this.users.create({ name: input.name, email, passwordHash });

    return toPublicUser(user);
  }

  /**
   * Checks the credentials and issues a token. An unknown email and a wrong password
   * produce the same error, so the API cannot be used to find out who has an account.
   */
  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.users.findByEmail(normaliseEmail(input.email));
    const passwordMatches = user && (await bcrypt.compare(input.password, user.passwordHash));

    if (!user || !passwordMatches) {
      throw new UnauthenticatedError('Invalid email or password');
    }

    const token = this.tokens.issue({ userId: user.id, role: user.role });
    return { token, user: toPublicUser(user) };
  }
}
