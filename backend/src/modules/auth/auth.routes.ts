import { Router } from 'express';
import { validateBody } from '../../middleware/validate';
import { AuthController } from './auth.controller';
import { registerSchema } from './auth.schemas';
import { AuthService } from './auth.service';

export function createAuthRouter(authService: AuthService): Router {
  const controller = new AuthController(authService);
  const router = Router();

  router.post('/register', validateBody(registerSchema), controller.register);

  return router;
}
