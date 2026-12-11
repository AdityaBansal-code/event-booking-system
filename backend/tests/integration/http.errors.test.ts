import request from 'supertest';
import { bearerFor } from '../helpers/authTokens';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma } from '../helpers/database';

const app = buildTestApp();

describe('HTTP-level errors use the same JSON error shape as everything else', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 400 INVALID_JSON for a body that is not valid JSON', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": not-json');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('answers 413 PAYLOAD_TOO_LARGE for a body over the size limit', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'x'.repeat(200_000) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('answers 404 NOT_FOUND as JSON for a route that does not exist', async () => {
    const response = await request(app).get('/api/does-not-exist').set('Authorization', bearerFor('USER'));

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/json/);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers 404 NOT_FOUND as JSON for a method a route does not support', async () => {
    const response = await request(app).patch('/api/auth/login').send({});

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('does not describe internal details of a malformed body in its message', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": not-json');

    expect(JSON.stringify(response.body)).not.toMatch(/Unexpected token|SyntaxError|at JSON/);
  });
});
