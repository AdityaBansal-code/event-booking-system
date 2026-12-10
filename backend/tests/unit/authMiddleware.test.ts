import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createAuthenticate } from '../../src/middleware/authenticate';
import { errorHandler } from '../../src/middleware/errorHandler';
import { requireAdmin } from '../../src/middleware/requireAdmin';
import { JwtTokenService } from '../../src/modules/auth/token.service';

const SECRET = 'middleware-test-secret';
const tokens = new JwtTokenService(SECRET, '1h');

function buildApp() {
  const app = express();
  const authenticate = createAuthenticate(tokens);

  app.get('/protected', authenticate, (req, res) => {
    res.json(req.user);
  });
  app.get('/admin-only', authenticate, requireAdmin, (_req, res) => {
    res.sendStatus(200);
  });
  app.use(errorHandler);

  return app;
}

const app = buildApp();

describe('authenticate', () => {
  it('answers 401 when there is no Authorization header', async () => {
    const response = await request(app).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each([
    ['a header without the Bearer scheme', 'Token abc'],
    ['a malformed token', 'Bearer not-a-jwt'],
    ['a token signed with another secret', `Bearer ${jwt.sign({ role: 'USER' }, 'other-secret', { subject: 'u1' })}`],
    ['an expired token', `Bearer ${jwt.sign({ role: 'USER' }, SECRET, { subject: 'u1', expiresIn: -10 })}`],
  ])('answers 401 for %s', async (_description, header) => {
    const response = await request(app).get('/protected').set('Authorization', header);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('lets a valid token through and exposes the user id and role to the handler', async () => {
    const token = tokens.issue({ userId: 'user-1', role: 'USER' });

    const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 'user-1', role: 'USER' });
  });
});

describe('requireAdmin', () => {
  it('answers 403 FORBIDDEN for a USER', async () => {
    const token = tokens.issue({ userId: 'user-1', role: 'USER' });

    const response = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('lets an ADMIN through', async () => {
    const token = tokens.issue({ userId: 'admin-1', role: 'ADMIN' });

    const response = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
  });
});
