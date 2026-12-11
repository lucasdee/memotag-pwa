import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** MUI's primary colour in its light and dark palettes, which the button takes. */
const PRIMARY = { light: 'rgb(25, 118, 210)', dark: 'rgb(144, 202, 249)' } as const;

type PromptCounter = { prompts: number };

/**
 * Fires the `beforeinstallprompt` that Chromium sends once the app can be installed. The dev
 * server registers no service worker, so it never comes by itself. Its `prompt` is counted.
 */
const offerInstall = (page: Page) =>
  page.evaluate(() => {
    const counter = window as unknown as PromptCounter;
    counter.prompts = 0;
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => void counter.prompts++ });
    window.dispatchEvent(event);
  });

const prompts = (page: Page) => page.evaluate(() => (window as unknown as PromptCounter).prompts);

const installButton = (page: Page) => page.getByRole('button', { name: 'Install App' });

test.describe('install button', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`offers the browser's install prompt once, in the ${scheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/');
      // The app has mounted, and with it the listener.
      await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
      await expect(installButton(page)).toHaveCount(0);

      await offerInstall(page);
      await expect(installButton(page)).toHaveCSS('background-color', PRIMARY[scheme]);

      await installButton(page).click();
      await expect(installButton(page)).toHaveCount(0);
      expect(await prompts(page)).toBe(1);
    });
  }
});
