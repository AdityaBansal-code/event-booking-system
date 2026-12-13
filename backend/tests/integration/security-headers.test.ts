import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma } from '../helpers/database';

const app = buildTestApp();

describe('Security headers', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('does not say which framework runs the API', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('tells browsers not to guess content types or frame the responses', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['strict-transport-security']).toContain('max-age=');
  });

  it('sends the headers on errors too', async () => {
    const response = await request(app).get('/api/no-such-route');

    expect(response.status).toBe(404);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
});
