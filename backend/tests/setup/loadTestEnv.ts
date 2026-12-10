// Tests must only ever see the Docker test database, never the Neon dev one.
process.loadEnvFile('.env.test');
