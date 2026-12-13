import { defineConfig, devices } from '@playwright/test'

/*
  Starts the real backend and the built frontend, then drives Chromium through them.
  The database must be a local one: global-setup empties it. Defaults match the Docker test database.
*/
export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://events:events@localhost:5433/events_test'
export const ADMIN = { email: 'e2e.admin@example.com', password: 'E2e-Admin-Password' }

// Ports away from the usual 3000 and 5173, so a running development server does not get in the way.
const API_PORT = 3100
const WEB_PORT = 4173

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  // The journey changes shared data (seats, bookings), so tests run one at a time.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      cwd: '../backend',
      url: `http://localhost:${API_PORT}/health`,
      env: { DATABASE_URL, JWT_SECRET: 'e2e-secret', JWT_EXPIRES_IN: '1h', PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // The production build, served by Vite's preview server, which forwards /api to the backend.
      command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
      cwd: '../frontend',
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}`, VITE_API_URL: '' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
