import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { shownName } from './support/users';

const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const themes = (page: Page) => page.getByRole('group', { name: 'Theme' });

test.describe('settings', () => {
  test('opens from the app bar on the Local tab, with the theme', async ({
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const page = await pageFor(alice);
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: shownName(alice), exact: true })).toBeVisible();
    await expect(themes(page)).toHaveCount(0);

    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();

    await expect(page).toHaveURL(/\/settings\/local$/);
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(tab(page, 'Local')).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByRole('tabpanel', { name: 'Local' }).getByRole('group', { name: 'Theme' }),
    ).toBeVisible();
  });

  test('keeps each tab at its own address', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings\/local$/);

    await tab(page, 'System').click();
    await expect(page).toHaveURL(/\/settings\/system$/);
    await expect(tab(page, 'System')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'System' })).toHaveText(
      'There are no system settings yet.',
    );
    await expect(themes(page)).toHaveCount(0);

    await page.reload();
    await expect(tab(page, 'System')).toHaveAttribute('aria-selected', 'true');

    await page.goBack();
    await expect(page).toHaveURL(/\/settings\/local$/);
    await expect(tab(page, 'Local')).toHaveAttribute('aria-selected', 'true');
    await expect(themes(page)).toBeVisible();
  });
});
