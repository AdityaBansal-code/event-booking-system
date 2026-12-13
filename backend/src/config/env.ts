import { z } from 'zod';

const environmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRES_IN: z.string().min(1).default('1h'),
  PORT: z.coerce.number().int().positive().default(3000),
  // Proxies in front of the app (2 on Render). The rate limit needs it to see each visitor's own address.
  TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
  // Browser origins allowed to call the API from another address, e.g. the deployed frontend.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter((origin) => origin !== ''),
    ),
});

export type Environment = z.infer<typeof environmentSchema>;

/**
 * Validates the environment once at startup so a missing setting stops the app
 * immediately, instead of failing later on the first request that needs it.
 */
export function loadEnv(source: Record<string, string | undefined>): Environment {
  const result = environmentSchema.safeParse(source);

  if (!result.success) {
    const invalidNames = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Invalid environment: ${invalidNames.join(', ')}`);
  }

  return result.data;
}
