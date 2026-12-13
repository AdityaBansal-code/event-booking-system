import { RequestHandler, Router } from 'express';
import { validateBody } from '../../middleware/validate';
import { AuthController } from './auth.controller';
import { loginSchema, registerSchema } from './auth.schemas';
import { AuthService } from './auth.service';

/** `loginLimit` runs before login, so a blocked address is answered without checking a password. */
export function createAuthRouter(authService: AuthService, loginLimit?: RequestHandler): Router {
  const controller = new AuthController(authService);
  const router = Router();
  const beforeLogin = loginLimit ? [loginLimit] : [];

  router.post('/register', validateBody(registerSchema), controller.register);
  router.post('/login', ...beforeLogin, validateBody(loginSchema), controller.login);

  return router;
}
