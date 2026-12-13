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

describe('loadEnv CORS_ORIGINS', () => {
  const required = { DATABASE_URL: 'postgresql://localhost/events', JWT_SECRET: 'a-secret' };

  it('allows no other origin by default', () => {
    expect(loadEnv(required).CORS_ORIGINS).toEqual([]);
  });

  it('reads a comma separated list, ignoring spaces, empty entries and a trailing slash', () => {
    const config = loadEnv({ ...required, CORS_ORIGINS: ' https://app.example.com/ ,http://localhost:5173,, ' });

    expect(config.CORS_ORIGINS).toEqual(['https://app.example.com', 'http://localhost:5173']);
  });
});

describe('loadEnv TRUST_PROXY_HOPS', () => {
  const required = { DATABASE_URL: 'postgresql://localhost/events', JWT_SECRET: 'a-secret' };

  it('trusts no proxy by default, so a visitor cannot fake their address', () => {
    expect(loadEnv(required).TRUST_PROXY_HOPS).toBe(0);
  });

  it('reads the number of proxies in front of the app', () => {
    expect(loadEnv({ ...required, TRUST_PROXY_HOPS: '1' }).TRUST_PROXY_HOPS).toBe(1);
  });

  it.each(['-1', '1.5', 'yes'])('rejects %s, which is not a whole number of proxies', (value) => {
    expect(() => loadEnv({ ...required, TRUST_PROXY_HOPS: value })).toThrow('TRUST_PROXY_HOPS');
  });
});
