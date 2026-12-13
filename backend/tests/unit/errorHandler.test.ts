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

  it.each([
    ['the database server cannot be reached', 'P1001'],
    ['connecting to the database timed out', 'P1002'],
    ['the database server closed the connection', 'P1017'],
  ])('answers 503 DATABASE_UNAVAILABLE with Retry-After when %s', async (_description, code) => {
    const response = await request(appThatThrows(prismaError(code))).get('/boom');

    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('5');
    expect(response.body.error).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'The service is temporarily unavailable, please try again in a moment',
    });
  });

  it('answers 503 DATABASE_UNAVAILABLE when Prisma cannot connect at all', async () => {
    const error = new Prisma.PrismaClientInitializationError("Can't reach database server", 'test', 'P1001');

    const response = await request(appThatThrows(error)).get('/boom');

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('database server');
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
