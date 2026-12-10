import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { apiAs, getSettings } from './support/api';
import { setGlobalRole } from './support/db';
import type { RegisteredUser, TestUser } from './support/users';

// Runs in the system-settings project (playwright.config.ts), after every other spec: turning
// registration off would fail their registrations.

const test = base.extend<{ admin: RegisteredUser }>({
  /**
   * A user with the global role ADMIN. Afterwards, even when the test failed, the system
   * settings go back to what they were, before the admin is deleted.
   */
  admin: async ({ createUser, request }, use) => {
    const admin = await createUser('admin');
    await setGlobalRole(admin.username, 'ADMIN');
    const before = await getSettings(request);
    await use(admin);
    await (await apiAs(request, admin)).updateSettings(before);
  },
});

// Both tests change the same setting, so they must not run at the same time.
test.describe.configure({ mode: 'default' });

const registrationSwitch = (page: Page) =>
  page.getByRole('switch', { name: 'Allow new users to register' });

const fillRegistration = async (page: Page, user: TestUser) => {
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password').fill(user.password);
};

test.describe('registration switch', () => {
  test('an admin turns registration off, which greys it out for visitors, and on again', async ({
    admin,
    pageFor,
  }) => {
    const adminPage = await pageFor(admin, 'admin');
    await adminPage.goto('/settings/system');
    const toggle = registrationSwitch(adminPage);
    await expect(toggle).toBeChecked();

    await toggle.uncheck();
    await expect(toggle).not.toBeChecked();
    // Enabled again once the change is saved.
    await expect(toggle).toBeEnabled();

    const visitor = await pageFor(null, 'visitor');
    await visitor.goto('/');
    await expect(visitor.getByText('Registration is turned off.')).toBeVisible();
    await expect(visitor.getByRole('link', { name: 'Register' })).toBeDisabled();
    await expect(visitor.getByRole('link', { name: 'Log in' })).toBeEnabled();

    await visitor.goto('/login');
    await expect(visitor.getByRole('link', { name: 'Register' })).toBeDisabled();

    await visitor.goto('/register');
    await expect(visitor.getByRole('alert')).toContainText(
      'Registration is turned off, so no new accounts can be created.',
    );
    await expect(visitor.getByLabel('Username')).toBeDisabled();
    await expect(visitor.getByRole('button', { name: 'Create account' })).toBeDisabled();

    await toggle.check();
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeEnabled();

    await visitor.goto('/');
    await visitor.getByRole('link', { name: 'Register' }).click();
    await expect(visitor.getByRole('heading', { name: 'Register' })).toBeVisible();
    await expect(visitor.getByLabel('Username')).toBeEnabled();
    await expect(visitor.getByRole('alert')).toHaveCount(0);
  });

  test('a registration refused because it was turned off meanwhile keeps what was typed', async ({
    admin,
    newUser,
    pageFor,
    request,
    errors,
  }) => {
    const visitor = await pageFor(null, 'visitor');
    await visitor.goto('/register');
    const user = newUser('visitor');
    await fillRegistration(visitor, user);

    await (await apiAs(request, admin)).updateSettings({ registrationEnabled: false });
    errors.allow(/^\[visitor\] POST \/auth\/register -> 403$/);
    await visitor.getByRole('button', { name: 'Create account' }).click();

    await expect(visitor.getByRole('alert')).toContainText('Registration is turned off');
    await expect(visitor.getByRole('button', { name: 'Create account' })).toBeDisabled();
    await expect(visitor.getByLabel('Username')).toBeDisabled();
    await expect(visitor.getByLabel('Username')).toHaveValue(user.username);
    await expect(visitor).toHaveURL(/\/register$/);
  });
});
