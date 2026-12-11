/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  // Integration tests share one database and truncate it, so test files must never run in parallel.
  maxWorkers: 1,
  setupFiles: ['<rootDir>/tests/setup/loadTestEnv.ts'],
};
