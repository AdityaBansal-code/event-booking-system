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

  it('defaults PORT to 3000 and JWT_EXPIRES_IN to 1h', () => {
    const environment = {
      DATABASE_URL: 'postgresql://localhost/events',
      JWT_SECRET: 'a-secret',
    };

    const config = loadEnv(environment);

    expect(config.PORT).toBe(3000);
    expect(config.JWT_EXPIRES_IN).toBe('1h');
  });

  it('reads PORT as a number', () => {
    const environment = {
      DATABASE_URL: 'postgresql://localhost/events',
      JWT_SECRET: 'a-secret',
      PORT: '4000',
    };

    expect(loadEnv(environment).PORT).toBe(4000);
  });
});
