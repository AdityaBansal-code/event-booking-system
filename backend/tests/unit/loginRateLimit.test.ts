import { EventEmitter } from 'events';
import { Request, Response } from 'express';
import { createLoginRateLimit } from '../../src/middleware/loginRateLimit';

const WINDOW_MS = 60_000;
const LIMIT = 3;

/** A response that can be finished by the test, the way the real one is finished by a handler. */
class FakeResponse extends EventEmitter {
  statusCode = 200;
  writableFinished = false;
  headers: Record<string, string> = {};
  body: unknown;

  set(name: string, value: string) {
    this.headers[name] = value;
    return this;
  }
  status(code: number) {
    this.statusCode = code;
    return this;
  }
  json(body: unknown) {
    this.body = body;
    return this;
  }
  finishWith(statusCode: number) {
    this.statusCode = statusCode;
    this.writableFinished = true;
    this.emit('close');
  }
}

describe('createLoginRateLimit', () => {
  let now = 1_000_000;
  beforeEach(() => {
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function attempt(limiter: ReturnType<typeof createLoginRateLimit>, ip: string, outcome: number) {
    const response = new FakeResponse();
    const next = jest.fn();
    limiter({ ip } as Request, response as unknown as Response, next);
    const admitted = next.mock.calls.length === 1;
    if (admitted) response.finishWith(outcome);
    return { admitted, response };
  }

  function failTimes(limiter: ReturnType<typeof createLoginRateLimit>, ip: string, times: number) {
    for (let count = 0; count < times; count++) attempt(limiter, ip, 401);
  }

  it('turns an address away once it has used up its failed guesses, telling it how long to wait', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    failTimes(limiter, '203.0.113.1', LIMIT);
    now += 10_000;

    const { admitted, response } = attempt(limiter, '203.0.113.1', 200);

    expect(admitted).toBe(false);
    expect(response.statusCode).toBe(429);
    expect(response.headers['Retry-After']).toBe('50');
  });

  it('lets the address back in once the window has passed', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    failTimes(limiter, '203.0.113.1', LIMIT);

    now += WINDOW_MS + 1;

    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(true);
  });

  it('lets the address back in when the window ends between two clean-ups', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    now += 100;
    failTimes(limiter, '203.0.113.1', LIMIT);
    // A request after a full window runs the clean-up while this window still has a moment to go...
    now += WINDOW_MS - 50;
    attempt(limiter, '198.51.100.7', 200);
    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(false);
    // ...so the end of the window is met by the check itself, not by the clean-up.
    now += 100;

    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(true);
  });

  it('starts a fresh window of failures after the old one ended', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    failTimes(limiter, '203.0.113.1', LIMIT);
    now += WINDOW_MS + 1;

    failTimes(limiter, '203.0.113.1', LIMIT - 1);

    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(true);
  });

  it('keeps each address separate', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    failTimes(limiter, '203.0.113.1', LIMIT);

    expect(attempt(limiter, '203.0.113.2', 200).admitted).toBe(true);
  });

  it('treats addresses in the same IPv6 subnet as one visitor, so rotating addresses does not help', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    failTimes(limiter, '2001:db8:abcd:12::1', LIMIT);

    expect(attempt(limiter, '2001:db8:abcd:12::ffff', 200).admitted).toBe(false);
  });

  it('does not count a guess as failed if the client hung up before an answer was sent', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    for (let count = 0; count < LIMIT + 2; count++) {
      const response = new FakeResponse();
      const next = jest.fn();
      limiter({ ip: '203.0.113.1' } as Request, response as unknown as Response, next);
      response.statusCode = 401;
      response.emit('close'); // closed, but never finished writing
    }

    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(true);
  });

  it('only counts answers of 401, not other errors', () => {
    const limiter = createLoginRateLimit({ windowMs: WINDOW_MS, limit: LIMIT });
    for (const status of [400, 500, 503, 409]) attempt(limiter, '203.0.113.1', status);
    attempt(limiter, '203.0.113.1', 400);

    expect(attempt(limiter, '203.0.113.1', 200).admitted).toBe(true);
  });
});
