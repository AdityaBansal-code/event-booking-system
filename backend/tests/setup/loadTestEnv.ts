import { config } from 'dotenv';

// Tests must only ever see the Docker test database, never the Neon dev one.
// override: true so values from .env.test win over anything already set.
config({ path: '.env.test', override: true });
