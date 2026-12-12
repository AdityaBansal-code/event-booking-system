import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development the browser talks to this server only, and /api is forwarded to the backend.
    // Same origin means no CORS to configure while building.
    // API_PROXY_TARGET overrides the address when port 3000 is taken by something else.
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    // Dates are formatted in the machine's time zone, so tests pin it to UTC to get the same text everywhere.
    env: { TZ: 'UTC' },
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15000,
  },
})
