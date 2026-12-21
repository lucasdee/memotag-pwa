import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { stubBattery } from './support/battery';

const PHONE = { width: 360, height: 740 };

const menuButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Menu' });
const menuItem = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });

/** How far the page is wider than the window: more than 0 means it scrolls sideways. */
const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('app bar', () => {
  test('shows the logo, loaded', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings/profile');

    const logo = page.getByRole('banner').getByRole('img', { name: 'Memotag' });
    await expect(logo).toBeVisible();
    // A broken image is still visible, as its alt text: check that the file was drawn.
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('on a phone, puts the links and Log out in a menu', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.setViewportSize(PHONE);
    await page.goto('/memos');

    await expect(menuButton(page)).toBeVisible();
    // Only the logo.
    await expect(page.getByRole('banner').getByRole('link')).toHaveAccessibleName('Memotag');
    await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0);
    expect(await horizontalOverflow(page)).toBe(0);

    await menuButton(page).click();
    await expect(page.getByRole('menuitem')).toHaveText([
      'Home',
      'Memos',
      'Shopping',
      'Settings',
      'Log out',
    ]);
    await expect(menuItem(page, 'Memos')).toHaveAttribute('aria-current', 'page');

    await menuItem(page, 'Settings').click();
    await expect(page).toHaveURL(/\/settings\/profile$/);
    await expect(page.getByRole('menu')).toBeHidden();

    await menuButton(page).click();
    await menuItem(page, 'Shopping').click();
    await expect(page).toHaveURL(/\/shopping-lists$/);
  });

  test('on a phone, logs out from the menu', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.setViewportSize(PHONE);
    await page.goto('/memos');

    await menuButton(page).click();
    await menuItem(page, 'Log out').click();
    await page
      .getByRole('dialog', { name: 'Do you want to log out?' })
      .getByRole('button', { name: 'Log out' })
      .click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  });

  test('keeps the links in the bar on wider screens', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.setViewportSize({ width: 900, height: 740 });
    await page.goto('/settings/profile');

    await expect(
      page.getByRole('navigation').getByRole('link', { name: 'Settings' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(menuButton(page)).toHaveCount(0);
    // 900 px is the narrowest screen that gets the links: they must still fit.
    await page.evaluate(() => document.fonts.ready);
    expect(await horizontalOverflow(page)).toBe(0);
  });

  test.describe('in Polish', () => {
    test.use({ locale: 'pl-PL' });

    test('fits the narrowest screen with links, with the date, time and battery on', async ({
      createUser,
      pageFor,
    }) => {
      const page = await pageFor(await createUser('alice'));
      await page.addInitScript(() => {
        localStorage.setItem('topBarClock', 'on');
        localStorage.setItem('topBarBattery', 'on');
      });
      await stubBattery(page);
      await page.setViewportSize({ width: 900, height: 740 });
      await page.goto('/settings/profile');

      const banner = page.getByRole('banner');
      await expect(banner.locator('time')).toBeVisible();
      await expect(banner.getByRole('img', { name: /^Bateria/ })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await horizontalOverflow(page)).toBe(0);
      // Rather than overflow, a button that lacks room wraps its label, and gets taller.
      const heights = await banner
        .locator('nav a, button')
        .evaluateAll((all) => all.map((element) => element.getBoundingClientRect().height));
      expect(heights).toHaveLength(5);
      expect(Math.max(...heights)).toBeLessThan(40);
    });
  });
});
