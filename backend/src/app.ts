import express from 'express';

export function createApp() {
  const app = express();

  app.get('/health', (_request, response) => {
    response.sendStatus(200);
  });

  return app;
}
