import { loadEnv } from '../../src/config/env';

describe('loadEnv', () => {
  it('fails fast and names DATABASE_URL when it is missing', () => {
    const environment = { JWT_SECRET: 'a-secret' };

    expect(() => loadEnv(environment)).toThrow('DATABASE_URL');
  });

  it('fails fast and names JWT_SECRET when it is missing', () => {
    const environment = { DATABASE_URL: 'postgresql://localhost/events' };

    expect(() => loadEnv(environment)).toThrow('JWT_SECRET');
  });

  it('returns the parsed configuration when everything is present', () => {
    const environment = {
      DATABASE_URL: 'postgresql://localhost/events',
      JWT_SECRET: 'a-secret',
    };

    const config = loadEnv(environment);

    expect(config.DATABASE_URL).toBe('postgresql://localhost/events');
    expect(config.JWT_SECRET).toBe('a-secret');
  });
});
