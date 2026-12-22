import { defineConfig, devices } from '@playwright/test';
import { API_URL, APP_URL } from './e2e/support/api';

// End-to-end tests: the app in a real browser against a running memotag-api.
// Playwright starts both servers unless they are already running (see docs/testing.md, "End-to-end tests").
const CI = !!process.env.CI;
// Set by scripts/e2e-local.mjs (npm run test:e2e:local): the API uses a database in Docker.
const DOCKER_DB = process.env.E2E_DB === 'docker';
/** Specs that change the system settings (see the system-settings project). */
const SYSTEM_SETTINGS_SPECS =
  /(registration-switch|email-verification|shopping-catalog|shopping-item-categories)\.spec\.ts$/;
/** Specs that build the app themselves (see the app-build project). */
const APP_BUILD_SPECS = /(app-update|share-target-worker)\.spec\.ts$/;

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
    // The app follows the browser's language, which is otherwise the machine's: the specs
    // expect English. A spec about another language sets its own with test.use({ locale }).
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [SYSTEM_SETTINGS_SPECS, APP_BUILD_SPECS],
    },
    {
      // Updating the app needs a production build with its service worker, which these specs
      // build and serve themselves (e2e/support/preview.ts). Vite refuses a second build of the
      // project while one runs, so they run one at a time, beside the others.
      name: 'app-build',
      use: { ...devices['Desktop Chrome'] },
      testMatch: APP_BUILD_SPECS,
      workers: 1,
    },
    {
      // Changing system settings changes them for every test at once: turning registration off
      // would fail the others, which register their users. So these run on their own, after
      // all the others have finished. Running them alone: `-- e2e/registration-switch.spec.ts
      // --no-deps`; never with --no-deps together with other specs.
      name: 'system-settings',
      use: { ...devices['Desktop Chrome'] },
      testMatch: SYSTEM_SETTINGS_SPECS,
      dependencies: ['chromium'],
      // One at a time, repeats (--repeat-each) and retries included.
      workers: 1,
    },
  ],
  webServer: [
    {
      // The tests register many users in a short time: the API's per-IP limits would stop them,
      // and at its usual bcrypt cost every register and login takes ~200 ms of its one thread,
      // which the workers queue behind. Every new password would also be sent to Have I Been
      // Pwned: test runs don't depend on an outside service. Its emails go to the mail catcher of
      // e2e/compose.yml, never to a mailbox the API's .env may name: dotenv doesn't override what
      // is set here. A backend that is already running must have been started with
      // RATE_LIMIT_ENABLED=false, BCRYPT_COST=4, PASSWORD_BREACH_CHECK=false and these
      // EMAIL_SUPPORT_* settings.
      command: process.env.E2E_API_CMD ?? 'npm run dev',
      cwd: process.env.API_DIR ?? '../memotag-api',
      env: {
        RATE_LIMIT_ENABLED: 'false',
        BCRYPT_COST: '4',
        PASSWORD_BREACH_CHECK: 'false',
        EMAIL_SUPPORT_SMTP_HOST: '127.0.0.1',
        EMAIL_SUPPORT_SMTP_PORT: '1025',
        EMAIL_SUPPORT_USER: 'e2e@example.com',
        EMAIL_SUPPORT_PASS: 'e2e',
      },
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
