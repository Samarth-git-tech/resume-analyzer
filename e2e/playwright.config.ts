import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests run against a RUNNING stack:
 *   dev:   docker compose up -d, then npm run dev in server/, client/ and the NLP service
 *   prod:  docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
 * Set E2E_BASE_URL for the prod stack, e.g. http://localhost:8080 (default is the Vite dev server).
 * The tests re-run `npm run seed` first, so they always start from the same demo data.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  workers: 1, // tests share one database
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
