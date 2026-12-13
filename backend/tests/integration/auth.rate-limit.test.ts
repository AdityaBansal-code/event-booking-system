import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';

const credentials = { email: 'asha@example.com', password: 'correct-horse' };
const wrongPassword = { ...credentials, password: 'wrong-password' };

// A small limit keeps the test fast; production uses the values in server.ts.
const limit = { windowMs: 60_000, limit: 3 };

describe('Failed login limit', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function registeredApp() {
    const app = buildTestApp({ loginRateLimit: limit });
    await request(app).post('/api/auth/register').send({ name: 'Asha Rao', ...credentials });
    return app;
  }

  it('answers 429 TOO_MANY_ATTEMPTS once the failed logins reach the limit, so passwords cannot be guessed', async () => {
    const app = await registeredApp();
    for (let attempt = 0; attempt < 3; attempt++) {
      expect((await request(app).post('/api/auth/login').send(wrongPassword)).status).toBe(401);
    }

    const response = await request(app).post('/api/auth/login').send(wrongPassword);

    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBeDefined();
    expect(response.body.error).toEqual({
      code: 'TOO_MANY_ATTEMPTS',
      message: 'Too many failed login attempts. Please wait a few minutes and try again.',
    });
  });

  it('blocks even the right password while the limit is reached', async () => {
    const app = await registeredApp();
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(app).post('/api/auth/login').send(wrongPassword);
    }

    const response = await request(app).post('/api/auth/login').send(credentials);

    expect(response.status).toBe(429);
  });

  it('does not count successful logins, so people sharing a network are not locked out', async () => {
    const app = await registeredApp();
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await request(app).post('/api/auth/login').send(credentials)).status).toBe(200);
    }

    const response = await request(app).post('/api/auth/login').send(wrongPassword);

    expect(response.status).toBe(401);
  });

  it('behind a trusted proxy, counts each visitor separately by their forwarded address', async () => {
    const app = buildTestApp({ loginRateLimit: limit, trustProxyHops: 1 });
    await request(app).post('/api/auth/register').send({ name: 'Asha Rao', ...credentials });
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(app).post('/api/auth/login').set('X-Forwarded-For', '203.0.113.1').send(wrongPassword);
    }

    const otherVisitor = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.2')
      .send(credentials);

    expect(otherVisitor.status).toBe(200);
  });

  it('does not limit other endpoints', async () => {
    const app = await registeredApp();
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(app).post('/api/auth/login').send(wrongPassword);
    }

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
  });
});
