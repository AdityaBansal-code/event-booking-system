import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';

const ALLOWED = 'https://app.example.com';

describe('CORS', () => {
  describe('when an origin is allowed', () => {
    const app = buildTestApp({ allowedOrigins: [ALLOWED] });

    it('answers the browser preflight for a booking request carrying a token', async () => {
      const response = await request(app)
        .options('/api/events/some-id/book')
        .set('Origin', ALLOWED)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'authorization,content-type');

      expect(response.status).toBe(204);
      expect(response.headers['access-control-allow-origin']).toBe(ALLOWED);
      expect(response.headers['access-control-allow-headers']).toMatch(/authorization/i);
      expect(response.headers['access-control-allow-methods']).toMatch(/POST/);
    });

    it('lets that origin read the real response', async () => {
      const response = await request(app).get('/health').set('Origin', ALLOWED);

      expect(response.headers['access-control-allow-origin']).toBe(ALLOWED);
    });

    it('gives another origin no permission', async () => {
      const response = await request(app).get('/health').set('Origin', 'https://evil.example.com');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  it('sends no CORS headers at all when no origin is configured', async () => {
    const response = await request(buildTestApp()).get('/health').set('Origin', ALLOWED);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
