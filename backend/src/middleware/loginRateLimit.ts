import { rateLimit } from 'express-rate-limit';

/**
 * Limits failed logins per address, so a password cannot be guessed by trying thousands of them.
 * Successful logins are not counted, so many people behind one network address are not locked out.
 * Counts are kept in memory: fine for one server, a shared store would be needed for several.
 */
export function createLoginRateLimit({ windowMs, limit }: { windowMs: number; limit: number }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: {
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Too many failed login attempts. Please wait a few minutes and try again.',
        },
      });
    },
  });
}
