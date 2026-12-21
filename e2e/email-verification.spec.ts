import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { apiAs, getSettings, login } from './support/api';
import { fillLoginForm, fillRegisterForm } from './support/auth';
import { endResendPause, setGlobalRole } from './support/db';
import { verificationEmail } from './support/mail';
import { shownName, type RegisteredUser } from './support/users';

// Runs in the system-settings project (playwright.config.ts), after every other spec: while
// email confirmation is required, the users they register couldn't log in.

const test = base.extend<{ admin: RegisteredUser }>({
  /**
   * A user with the global role ADMIN, who requires new users to confirm their email address.
   * Afterwards, even when the test failed, the settings go back to what they were. Turning
   * confirmation off first confirms the accounts the test left waiting for their code, so they
   * can be deleted: this fixture uses createUser, so it ends before the users are deleted.
   * Automatic, as every test here needs confirmation required.
   */
  admin: [
    async ({ createUser, request }, use) => {
      const admin = await createUser('admin');
      await setGlobalRole(admin.username, 'ADMIN');
      const before = await getSettings(request);
      await (await apiAs(request, admin)).updateSettings({ emailVerificationRequired: true });
      await use(admin);
      const api = await apiAs(request, admin);
      await api.updateSettings({ emailVerificationRequired: false });
      await api.updateSettings(before);
    },
    { auto: true },
  ],
});

// The tests share the setting, so they must not run at the same time.
test.describe.configure({ mode: 'default' });

/** A code that isn't `code`. */
const otherThan = (code: string) => (code === '00000000' ? '11111111' : '00000000');

const enterCode = async (page: Page, code: string) => {
  await page.getByLabel('Code').fill(code);
  await page.getByRole('button', { name: 'Confirm' }).click();
};

test.describe('email confirmation', () => {
  test('a new user confirms their address with the emailed code, and is signed in', async ({
    newUser,
    pageFor,
    errors,
  }) => {
    const visitor = await pageFor(null, 'visitor');
    const user = newUser('newbie');
    await visitor.goto('/register');
    // Signing in right after registering is how the app learns a code is needed.
    errors.allow(
      /^\[visitor\] POST \/auth\/login -> 403$/,
      /^\[visitor\] POST \/auth\/verify-email -> 403$/,
    );

    await fillRegisterForm(visitor, user);

    await expect(
      visitor.getByRole('heading', { name: 'Confirm your email address' }),
    ).toBeVisible();
    await expect(visitor.getByText(`We sent an 8-digit code to ${user.email}.`)).toBeVisible();
    // The code was just sent, so the API sends no other for a minute.
    await expect(visitor.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
    const { subject, code } = await verificationEmail(user.email);
    expect(subject).toBe(`Your Memotag code: ${code}`);

    await enterCode(visitor, otherThan(code));
    await expect(visitor.getByText('The code is incorrect')).toBeVisible();

    await enterCode(visitor, code);
    await expect(visitor.getByRole('heading', { name: shownName(user) })).toBeVisible();
    await expect(visitor).toHaveURL(/\/settings\/profile$/);
  });

  test('a mistyped address is corrected by going back and registering again', async ({
    newUser,
    pageFor,
    errors,
  }) => {
    const visitor = await pageFor(null, 'visitor');
    const user = newUser('typo');
    // Another domain, not a longer name: Mailpit's search also finds addresses that contain it.
    const mistyped = user.email.replace(/com$/, 'org');
    await visitor.goto('/register');
    errors.allow(/^\[visitor\] POST \/auth\/login -> 403$/);

    await fillRegisterForm(visitor, { ...user, email: mistyped });
    await expect(visitor.getByText(`We sent an 8-digit code to ${mistyped}.`)).toBeVisible();

    await visitor.getByRole('button', { name: 'Back' }).click();
    // The same username and password: the API replaces the account still waiting for its code.
    await fillRegisterForm(visitor, user);
    await expect(visitor.getByText(`We sent an 8-digit code to ${user.email}.`)).toBeVisible();

    const { code } = await verificationEmail(user.email);
    await enterCode(visitor, code);
    await expect(visitor.getByRole('heading', { name: shownName(user) })).toBeVisible();
    await expect(visitor.getByText(user.email)).toBeVisible();
  });

  test('logging in asks for the code, and a new code replaces the old one', async ({
    createUser,
    pageFor,
    errors,
  }) => {
    const user = await createUser('waiting');
    const { code: first } = await verificationEmail(user.email);
    await endResendPause(user.username);
    const page = await pageFor(null, 'user');
    await page.goto('/login');
    errors.allow(
      /^\[user\] POST \/auth\/login -> 403$/,
      /^\[user\] POST \/auth\/verify-email -> 403$/,
    );

    await fillLoginForm(page, user.username, user.password);

    await expect(page.getByRole('heading', { name: 'Confirm your email address' })).toBeVisible();
    await page.getByRole('button', { name: 'Send a new code' }).click();
    await expect(
      page.getByText('A new code is on its way. Only the newest code works.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
    const { code: second } = await verificationEmail(user.email, first);

    await enterCode(page, first);
    await expect(page.getByText('The code is incorrect')).toBeVisible();

    await enterCode(page, second);
    await expect(page.getByRole('heading', { name: shownName(user) })).toBeVisible();
  });

  test('an admin turning confirmation off lets the accounts waiting for their code log in', async ({
    admin,
    createUser,
    pageFor,
    request,
  }) => {
    const waiting = await createUser('waiting');
    expect(await login(request, waiting), 'logged in before confirming').toBeNull();

    const adminPage = await pageFor(admin, 'admin');
    await adminPage.goto('/settings/system');
    const toggle = adminPage.getByRole('switch', {
      name: 'Require new users to confirm their email address',
    });
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await expect(toggle).not.toBeChecked();
    // Enabled again once the change is saved.
    await expect(toggle).toBeEnabled();

    const page = await pageFor(waiting, 'waiting');
    await page.goto('/settings/profile');
    await expect(page.getByRole('heading', { name: shownName(waiting) })).toBeVisible();
  });
});

test.describe('email confirmation in Polish', () => {
  test.use({ locale: 'pl-PL' });

  test('the new code is emailed in the language the app is in', async ({
    createUser,
    pageFor,
    errors,
  }) => {
    const user = await createUser('waiting');
    const { code: first } = await verificationEmail(user.email);
    await endResendPause(user.username);
    const page = await pageFor(null, 'user');
    await page.goto('/login');
    errors.allow(/^\[user\] POST \/auth\/login -> 403$/);

    await page.getByLabel('Nazwa użytkownika').fill(user.username);
    await page.getByLabel('Hasło').fill(user.password);
    await page.getByRole('button', { name: 'Zaloguj się' }).click();
    await page.getByRole('button', { name: 'Wyślij nowy kod' }).click();

    const { subject, code } = await verificationEmail(user.email, first);
    expect(subject).toBe(`Twój kod do Memotag: ${code}`);
  });
});
