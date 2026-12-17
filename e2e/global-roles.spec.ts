import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { setGlobalRole } from './support/db';
import { userLabel, type TestUser } from './support/users';

// Only the test's own users change roles, so this runs beside the other specs.

const rolesHeading = (page: Page) => page.getByRole('heading', { name: 'Roles' });

const registrationSwitch = (page: Page) =>
  page.getByRole('switch', { name: 'Allow new users to register' });

/** Finds the user in Settings > System's Roles and picks the role for them. */
const pickRole = async (page: Page, user: TestUser, role: string, label = userLabel(user)) => {
  await page.getByRole('searchbox', { name: 'Find a user' }).fill(user.username);
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: role, exact: true }).click();
};

test.describe('global roles', () => {
  test('an admin makes a user a MOD, then an ADMIN, who can then manage settings and roles', async ({
    createUser,
    pageFor,
  }) => {
    const admin = await createUser('admin');
    await setGlobalRole(admin.username, 'ADMIN');
    const bob = await createUser('bob');
    const adminPage = await pageFor(admin, 'admin');
    await adminPage.goto('/settings/system');

    await pickRole(adminPage, bob, 'MOD');
    const bobsRole = adminPage.getByRole('combobox', { name: userLabel(bob), exact: true });
    await expect(bobsRole).toHaveText('MOD');

    const bobPage = await pageFor(bob, 'bob');
    await bobPage.goto('/settings/system');
    await expect(registrationSwitch(bobPage)).toBeDisabled();
    await expect(rolesHeading(bobPage)).toBeHidden();

    await pickRole(adminPage, bob, 'ADMIN');
    await expect(bobsRole).toHaveText('ADMIN');

    // Bob's session is the same; the role takes effect without logging in again.
    await bobPage.reload();
    await expect(registrationSwitch(bobPage)).toBeEnabled();
    await expect(rolesHeading(bobPage)).toBeVisible();
  });

  test('an admin gives up the ADMIN role after confirming, and loses the admin settings', async ({
    createUser,
    pageFor,
  }) => {
    const admin = await createUser('admin');
    // Another admin, so this one isn't the last.
    const other = await createUser('other');
    await setGlobalRole(admin.username, 'ADMIN');
    await setGlobalRole(other.username, 'ADMIN');
    const page = await pageFor(admin, 'admin');
    await page.goto('/settings/system');
    const own = `${userLabel(admin)} (you)`;

    await pickRole(page, admin, 'USER', own);
    const dialog = page.getByRole('dialog', { name: 'Change your own role to USER?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('combobox', { name: own, exact: true })).toHaveText('ADMIN');

    await pickRole(page, admin, 'USER', own);
    await dialog.getByRole('button', { name: 'Change my role' }).click();

    await expect(rolesHeading(page)).toBeHidden();
    await expect(registrationSwitch(page)).toBeDisabled();
    await expect(page.getByText('Only administrators can change them.')).toBeVisible();
  });
});
