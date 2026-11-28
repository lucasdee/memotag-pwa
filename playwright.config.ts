import { defineConfig, devices } from '@playwright/test';
import { API_URL } from './e2e/support/api';

// End-to-end tests: the app in a real browser against a running insane-node-rest-api.
// Playwright starts both servers unless they are already running (see README, "End-to-end tests").
const CI = !!process.env.CI;
// Set by scripts/e2e-local.mjs (npm run test:e2e:local): the API uses a database in Docker.
const DOCKER_DB = process.env.E2E_DB === 'docker';
const APP_URL = 'http://localhost:5173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // Every test registers users, and every request goes to the database. With the hosted test
  // database in the API's .env, a few workers are faster than many.
  workers: process.env.E2E_WORKERS
    ? Number(process.env.E2E_WORKERS)
    : CI || DOCKER_DB
      ? undefined
      : 2,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // The tests register many users in a short time: the API's per-IP limits would stop them.
      // A backend that is already running must have been started with RATE_LIMIT_ENABLED=false.
      command: process.env.E2E_API_CMD ?? 'npm run dev',
      cwd: process.env.API_DIR ?? '../insane-node-rest-api',
      env: { RATE_LIMIT_ENABLED: 'false' },
      url: `${API_URL}/health/ready`,
      // With the Docker database, an API that is already running could be connected to
      // another database: Playwright then stops, saying the port is taken.
      reuseExistingServer: !CI && !DOCKER_DB,
      timeout: 120_000,
    },
    {
      // --strictPort: if 5173 is taken, fail instead of serving on another port the tests don't use.
      command: 'npm run dev -- --strictPort',
      url: APP_URL,
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
