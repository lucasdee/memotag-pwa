import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { stubBattery } from './support/battery';

const PHONE = { width: 360, height: 740 };
const CLOCK = 'Show the date and time in the top bar';
const BATTERY = 'Show the battery level in the top bar';

const toggle = (page: Page, name: string) => page.getByRole('switch', { name });
const clock = (page: Page) => page.getByRole('banner').locator('time');
const battery = (page: Page) => page.getByRole('banner').getByRole('img', { name: /^Battery/ });

/** How far the page is wider than the window: more than 0 means it scrolls sideways. */
const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('top bar date, time and battery', () => {
  test('shows the date and time once turned on, after a reload too', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings/local');
    await expect(toggle(page, CLOCK)).not.toBeChecked();
    await expect(clock(page)).toHaveCount(0);

    await toggle(page, CLOCK).click();
    await expect(clock(page)).toHaveText(/\d{1,2}:\d{2}/);
    // On a wide screen it sits at the right end of the bar, after Log out.
    const [logOutBox, clockBox] = await Promise.all([
      page.getByRole('banner').getByRole('button', { name: 'Log out' }).boundingBox(),
      clock(page).boundingBox(),
    ]);
    expect(clockBox!.x).toBeGreaterThan(logOutBox!.x + logOutBox!.width);

    await page.reload();
    await expect(toggle(page, CLOCK)).toBeChecked();
    await expect(clock(page)).toBeVisible();

    await toggle(page, CLOCK).click();
    await expect(clock(page)).toHaveCount(0);
  });

  test.describe('on a phone', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('shows the battery level above the date and time, also turned sideways', async ({
      createUser,
      pageFor,
    }) => {
      const page = await pageFor(await createUser('alice'));
      await stubBattery(page);
      await page.setViewportSize(PHONE);
      await page.goto('/settings/local');

      await toggle(page, BATTERY).click();
      await toggle(page, CLOCK).click();

      await expect(battery(page)).toHaveAccessibleName('Battery 42%');
      await expect(battery(page)).toHaveText('42%');
      await expect(battery(page).getByTestId('Battery30Icon')).toBeVisible();
      await expect(clock(page)).toBeVisible();
      const [batteryBox, clockBox] = await Promise.all([
        battery(page).boundingBox(),
        clock(page).boundingBox(),
      ]);
      expect(batteryBox!.y).toBeLessThan(clockBox!.y);
      expect(await horizontalOverflow(page)).toBe(0);

      await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
      await expect(battery(page)).toHaveAccessibleName('Battery 42%');
      await expect(clock(page)).toBeVisible();
    });
  });

  test('shows a laptop’s battery level', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await stubBattery(page);
    await page.goto('/settings/local');

    await toggle(page, BATTERY).click();

    await expect(battery(page)).toHaveAccessibleName('Battery 42%');
  });

  test('leaves the battery out at 100% and charging, as a PC without one reports', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await stubBattery(page, { level: 1, charging: true });
    await page.goto('/settings/local');

    await toggle(page, BATTERY).click();
    await toggle(page, CLOCK).click();

    await expect(clock(page)).toBeVisible();
    await expect(battery(page)).toHaveCount(0);
  });
});
