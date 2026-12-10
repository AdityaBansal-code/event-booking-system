import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma } from '../helpers/database';

describe('GET /health', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('responds 200 so deployments can check the API is up', async () => {
    const response = await request(buildTestApp()).get('/health');

    expect(response.status).toBe(200);
  });
});
