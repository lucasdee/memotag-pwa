import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { shownName } from './support/users';
import { contentEditor, setEditorMode } from './support/memos';

const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const themes = (page: Page) => page.getByRole('group', { name: 'Theme' });
const editorModeButton = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Editor mode' }).getByRole('button', { name, exact: true });

test.describe('settings', () => {
  test('opens from the app bar on the Profile tab, the first one', async ({
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const page = await pageFor(alice);
    await page.goto('/memos');

    await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();

    await expect(page).toHaveURL(/\/settings\/profile$/);
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('tab').first()).toHaveText('Profile');
    await expect(tab(page, 'Profile')).toHaveAttribute('aria-selected', 'true');
    await expect(
      page
        .getByRole('tabpanel', { name: 'Profile' })
        .getByRole('heading', { name: shownName(alice), exact: true }),
    ).toBeVisible();
    await expect(themes(page)).toHaveCount(0);

    await tab(page, 'Local').click();
    await expect(page).toHaveURL(/\/settings\/local$/);
    await expect(
      page.getByRole('tabpanel', { name: 'Local' }).getByRole('group', { name: 'Theme' }),
    ).toBeVisible();
  });

  test('keeps each tab at its own address', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings/local');

    await tab(page, 'System').click();
    await expect(page).toHaveURL(/\/settings\/system$/);
    await expect(tab(page, 'System')).toHaveAttribute('aria-selected', 'true');
    // Every user sees the system settings; only admins can change them.
    const system = page.getByRole('tabpanel', { name: 'System' });
    const registration = system.getByRole('switch', { name: 'Allow new users to register' });
    await expect(registration).toBeChecked();
    await expect(registration).toBeDisabled();
    await expect(system.getByText(/Only administrators can change them\./)).toBeVisible();
    await expect(themes(page)).toHaveCount(0);

    await page.reload();
    await expect(tab(page, 'System')).toHaveAttribute('aria-selected', 'true');

    await page.goBack();
    await expect(page).toHaveURL(/\/settings\/local$/);
    await expect(tab(page, 'Local')).toHaveAttribute('aria-selected', 'true');
    await expect(themes(page)).toBeVisible();
  });

  test('sets the mode memo editors open in, which the editor changes too', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings/local');
    await expect(editorModeButton(page, 'Formatted')).toHaveAttribute('aria-pressed', 'true');

    await editorModeButton(page, 'Markdown').click();
    await page.goto('/memos/new');
    await expect(contentEditor(page)).toHaveClass(/cm-content/);

    await setEditorMode(page, 'Formatted');
    await page.goto('/settings/local');
    await expect(editorModeButton(page, 'Formatted')).toHaveAttribute('aria-pressed', 'true');
    await expect(editorModeButton(page, 'Markdown')).toHaveAttribute('aria-pressed', 'false');
  });
});
