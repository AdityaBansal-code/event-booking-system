import express from 'express';
import { errorHandler } from './middleware/errorHandler';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';

export interface AppDependencies {
  authService: AuthService;
}

/** Builds the app from its dependencies, so tests can wire real or fake ones without opening a port. */
export function createApp(dependencies: AppDependencies) {
  const app = express();

  app.use(express.json());

  app.get('/health', (_request, response) => {
    response.sendStatus(200);
  });

  app.use('/api/auth', createAuthRouter(dependencies.authService));

  app.use(errorHandler);

  return app;
}
