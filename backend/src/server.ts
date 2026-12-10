import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadEnv } from './config/env';
import { AuthService } from './modules/auth/auth.service';
import { JwtTokenService } from './modules/auth/token.service';
import { PrismaUserRepository } from './modules/auth/user.repository';

const env = loadEnv(process.env);

const prisma = new PrismaClient();
const tokens = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
const authService = new AuthService(new PrismaUserRepository(prisma), tokens);

createApp({ authService }).listen(env.PORT, () => {
  console.log(`API listening on port ${env.PORT}`);
});
