import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';
import { prisma, resetDatabase } from '../helpers/database';

const app = buildTestApp();

const validRegistration = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  password: 'correct-horse',
};

describe('POST /api/auth/register', () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates the user and answers 201 without the password hash', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'USER',
    });
  });

  it('stores the password hashed in the database', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(stored.passwordHash).not.toBe(validRegistration.password);
  });

  it('ignores a role sent in the body, so nobody can self-assign ADMIN', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, role: 'ADMIN' });

    expect(response.status).toBe(201);
    expect(response.body.role).toBe('USER');
  });

  it('answers 409 EMAIL_TAKEN for an existing email in a different letter case', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'ASHA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['an invalid email', { ...validRegistration, email: 'not-an-email' }],
    ['a password shorter than 8 characters', { ...validRegistration, password: 'short' }],
    ['a missing name', { email: 'asha@example.com', password: 'correct-horse' }],
  ])('answers 400 VALIDATION_ERROR for %s', async (_description, body) => {
    const response = await request(app).post('/api/auth/register').send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
