import jwt from 'jsonwebtoken';
import request from 'supertest';
import { buildTestApp, TEST_JWT_SECRET } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';

const app = buildTestApp();

const credentials = { email: 'asha@example.com', password: 'correct-horse' };

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await resetDatabase();
    await request(app).post('/api/auth/register').send({ name: 'Asha Rao', ...credentials });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('answers 200 with a JWT for the user and the public user details', async () => {
    const response = await request(app).post('/api/auth/login').send(credentials);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'USER',
    });
    const payload = jwt.verify(response.body.token, TEST_JWT_SECRET) as jwt.JwtPayload;
    expect(payload.sub).toBe(response.body.user.id);
    expect(payload.role).toBe('USER');
  });

  it('answers 401 for a wrong password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('answers the same 401 for an unknown email, so accounts cannot be discovered', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it.each([
    ['a missing password', { email: 'asha@example.com' }],
    ['an invalid email', { email: 'not-an-email', password: 'correct-horse' }],
  ])('answers 400 VALIDATION_ERROR for %s', async (_description, body) => {
    const response = await request(app).post('/api/auth/login').send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
