import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { buildApp, serveApp } from './support/preview';

const INSTALLING = 'A new version of Memotag is being installed…';
const READY = 'A new version of Memotag is ready. Reload to start using it.';

type App = {
  /** Where the build is served. */
  url: string;
  /** Builds the app again as version `buildId`, which then replaces the one served. */
  publish: (buildId: string) => Promise<void>;
  /** Holds back the files a new service worker downloads, until `endHold`. */
  holdInstall: () => Promise<void>;
  endHold: () => Promise<void>;
};

const test = base.extend<{ app: App }>({
  // A production build of its own, served by vite preview: only a build has a service worker.
  // Playwright reads a fixture's dependencies from its first parameter, so it must be a pattern.
  // eslint-disable-next-line no-empty-pattern
  app: async ({}, use, testInfo) => {
    const outDir = testInfo.outputPath('dist');
    await buildApp(outDir, 'v1');
    const server = await serveApp(outDir);
    // The preview server's switches (preview.vite.config.ts), called from here, not the page.
    const call = async (path: string) => void (await fetch(`${server.url}${path}`));
    await use({
      url: server.url,
      publish: (buildId) => buildApp(outDir, buildId),
      holdInstall: () => call('/__e2e/hold'),
      endHold: () => call('/__e2e/release'),
    });
    server.stop();
  },
});

/** The version a page runs (`meta[name="e2e-build"]`, written by the E2E build). */
const version = (page: Page) => page.locator('meta[name="e2e-build"]').getAttribute('content');

/** Opens the app and waits until its service worker controls the page. */
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
};

test.describe('a new version of the app', () => {
  // Two production builds and a preview server per run.
  test.slow();

  test('installs in the background, then waits for Reload in each tab', async ({
    app,
    page,
    context,
    errors,
  }) => {
    // Reloading cancels requests the page was still making, such as the session refresh.
    errors.allow(new RegExp(`request failed: \\S+ ${app.url}/\\S* net::ERR_ABORTED$`));
    await context.clock.install();
    const other = await context.newPage();
    errors.watch(other, 'other tab');
    await open(page, app.url);
    await open(other, app.url);
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

    // The new version's files are held back, so its install can be seen going on.
    await app.holdInstall();
    await app.publish('v2');
    // The app's hourly check finds the new version.
    await context.clock.fastForward('01:00:00');
    await expect(page.getByText(INSTALLING)).toBeVisible();
    await expect(other.getByText(INSTALLING)).toBeVisible();
    await expect(page.getByText(READY)).toBeHidden();
    await app.endHold();

    await expect(page.getByText(READY)).toBeVisible();
    await expect(other.getByText(READY)).toBeVisible();

    // Later keeps the running version, also once Workbox reports the waiting version itself.
    await other.getByRole('button', { name: 'Later' }).click();
    await expect(other.getByText(READY)).toBeHidden();
    await other.waitForTimeout(1000);
    await expect(other.getByText(READY)).toBeHidden();
    expect(await version(other)).toBe('v1');

    // Reload switches this tab to the new version.
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect.poll(() => version(page)).toBe('v2');
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
    await expect(page.getByText(READY)).toBeHidden();

    // The other tab now runs old code under the new version: it asks again, without reloading.
    await expect(other.getByText(READY)).toBeVisible();
    expect(await version(other)).toBe('v1');
    await other.getByRole('button', { name: 'Reload' }).click();
    await expect.poll(() => version(other)).toBe('v2');
  });
});
