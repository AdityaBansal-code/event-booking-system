import { RequestHandler } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';

interface Failures {
  count: number;
  /** When the window that started with the first failure ends. */
  resetAt: number;
}

/**
 * Limits wrong-password guesses per address, so a password cannot be found by trying thousands of them.
 *
 * Only a finished login that answered 401 counts as a failure. Successful logins, malformed requests and
 * requests turned away by this limit do not, so people sharing one network address are not locked out, and
 * a burst of logins cannot lock an address for the whole window.
 *
 * A guess that is still being checked counts against the limit too. Without that, a hundred guesses sent at
 * the same moment would all be let through before the first one failed.
 *
 * Counts are kept in memory: fine for one server, a shared store would be needed for several.
 */
export function createLoginRateLimit({ windowMs, limit }: { windowMs: number; limit: number }): RequestHandler {
  const failures = new Map<string, Failures>();
  const inProgress = new Map<string, number>();
  let lastCleanup = Date.now();

  /** Forgets expired entries now and then, so the map cannot grow forever. */
  function cleanUp(now: number) {
    if (now - lastCleanup < windowMs) return;
    lastCleanup = now;
    for (const [key, entry] of failures) {
      if (entry.resetAt <= now) failures.delete(key);
    }
  }

  return (request, response, next) => {
    const now = Date.now();
    cleanUp(now);

    // IPv6 addresses are grouped by subnet, so one person cannot dodge the limit by rotating addresses.
    const key = ipKeyGenerator(request.ip ?? '');
    let entry = failures.get(key);
    if (entry && entry.resetAt <= now) {
      failures.delete(key);
      entry = undefined;
    }

    const guessesInProgress = inProgress.get(key) ?? 0;
    if ((entry?.count ?? 0) + guessesInProgress >= limit) {
      const secondsLeft = entry ? Math.ceil((entry.resetAt - now) / 1000) : 1;
      response.set('Retry-After', String(Math.max(secondsLeft, 1)));
      response.status(429).json({
        error: {
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Too many failed login attempts. Please wait a few minutes and try again.',
        },
      });
      return;
    }

    inProgress.set(key, guessesInProgress + 1);
    // 'close' also fires when the client hangs up early, so a guess in progress is never left counted.
    response.once('close', () => {
      const remaining = (inProgress.get(key) ?? 1) - 1;
      if (remaining > 0) inProgress.set(key, remaining);
      else inProgress.delete(key);

      if (response.statusCode !== 401 || !response.writableFinished) return;
      const current = failures.get(key);
      if (current && current.resetAt > Date.now()) current.count += 1;
      else failures.set(key, { count: 1, resetAt: Date.now() + windowMs });
    });

    next();
  };
}
