import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const KEEP_ON = 'Keep the screen on';

type WakeLockLog = { requested: number; released: number };

const toggle = (page: Page) => page.getByRole('switch', { name: KEEP_ON });
/** How many wake locks the page holds. Counted, as the dev server's StrictMode takes one twice. */
const held = (page: Page) =>
  page.evaluate(() => {
    const { requested, released } = (window as unknown as { wakeLockLog: WakeLockLog }).wakeLockLog;
    return requested - released;
  });

/**
 * A wake lock that grants every request and counts requests and releases in
 * `window.wakeLockLog`: headless Chromium may refuse the real one, and nothing on the page
 * shows whether it is held.
 */
const stubWakeLock = (page: Page) =>
  page.addInitScript(() => {
    const wakeLockLog = { requested: 0, released: 0 };
    Object.assign(window, { wakeLockLog });
    const request = () => {
      wakeLockLog.requested++;
      const lock = {
        released: false,
        release: async () => {
          lock.released = true;
          wakeLockLog.released++;
        },
      };
      return Promise.resolve(lock);
    };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  });

test.describe('keep the screen on', () => {
  test('keeps the screen on once turned on, after a reload too', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await stubWakeLock(page);
    await page.goto('/settings/local');
    await expect(toggle(page)).toBeEnabled();
    await expect(toggle(page)).not.toBeChecked();
    expect(await held(page)).toBe(0);

    await toggle(page).click();
    await expect.poll(() => held(page)).toBe(1);

    await page.reload();
    await expect(toggle(page)).toBeChecked();
    await expect.poll(() => held(page)).toBe(1);

    await toggle(page).click();
    await expect.poll(() => held(page)).toBe(0);
  });

  test('greys the switch out where the browser can’t keep the screen on', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('bob'));
    await page.addInitScript(() => {
      delete (Navigator.prototype as { wakeLock?: unknown }).wakeLock;
    });
    await page.goto('/settings/local');

    await expect(toggle(page)).toBeDisabled();
    await expect(toggle(page)).toHaveAccessibleDescription(
      'This browser can’t keep the screen on.',
    );
  });
});
