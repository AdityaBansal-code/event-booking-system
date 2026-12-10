import request from 'supertest';
import { createApp } from '../../src/app';

describe('GET /health', () => {
  it('responds 200 so deployments can check the API is up', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.status).toBe(200);
  });
});
