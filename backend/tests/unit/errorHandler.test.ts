import { Prisma } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/middleware/errorHandler';

function appThatThrows(error: Error) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('database message with internal details', {
    code,
    clientVersion: 'test',
  });
}

describe('errorHandler', () => {
  it.each([
    ['the connection pool is exhausted', 'P2024'],
    ['a transaction could not start in time', 'P2028'],
  ])('answers 503 TEMPORARILY_BUSY with Retry-After when %s', async (_description, code) => {
    const response = await request(appThatThrows(prismaError(code))).get('/boom');

    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('1');
    expect(response.body.error).toEqual({
      code: 'TEMPORARILY_BUSY',
      message: 'Too many people are using the service right now, please try again in a moment',
    });
  });

  it('keeps answering 500 INTERNAL_ERROR for other database errors, without leaking details', async () => {
    const response = await request(appThatThrows(prismaError('P2002'))).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('internal details');
  });

  it('answers 500 INTERNAL_ERROR for an unexpected error, without leaking its message', async () => {
    const response = await request(appThatThrows(new Error('secret stack detail'))).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('secret stack detail');
  });
});
