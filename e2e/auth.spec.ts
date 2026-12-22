import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { API_URL } from './support/api';
import { expectWelcome, fillLoginForm, fillRegisterForm, refreshCookie } from './support/auth';
import { shownName, type TestUser } from './support/users';

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

/** Waits for the user's Settings > Profile tab. */
const expectProfile = async (page: Page, user: TestUser) => {
  await expect(heading(page, shownName(user))).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/profile$/);
};

test.describe('signed out', () => {
  test('the home screen offers Log in and Register', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Register' })).toBeVisible();
  });

  test('a protected page sends you to login, and back after logging in', async ({
    page,
    errors,
    createUser,
  }) => {
    errors.allow(/POST \/auth\/login -> 401$/);
    const user = await createUser('alice');

    await page.goto('/settings/profile');
    await expect(heading(page, 'Log in')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await fillLoginForm(page, user.username, 'not-the-password');
    await expect(page.getByText('Invalid username or password.')).toBeVisible();

    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expectProfile(page, user);
  });
});

test.describe('registration', () => {
  test('registering shows the Welcome page, and the new profile in the settings', async ({
    page,
    newUser,
  }) => {
    const user = newUser('alice');

    await page.goto('/');
    await page.getByRole('link', { name: 'Register' }).click();
    await expect(heading(page, 'Register')).toBeVisible();
    await fillRegisterForm(page, user);

    await expectWelcome(page, user);
    await page.getByRole('link', { name: 'Settings' }).click();
    await expectProfile(page, user);
    await expect(page.getByText(`@${user.username}`)).toBeVisible();
    await expect(page.getByText(user.email)).toBeVisible();
    await expect(page.getByText('USER', { exact: true })).toBeVisible();
  });

  test('without a display name, the Welcome page and the profile show the username', async ({
    page,
    newUser,
  }) => {
    const user = newUser('bob', { displayName: null });

    await page.goto('/register');
    await fillRegisterForm(page, user);

    await expectWelcome(page, user);
    await page.getByRole('link', { name: 'Settings' }).click();
    await expectProfile(page, user);
  });

  test('a taken username is marked on its field', async ({ page, errors, newUser, createUser }) => {
    errors.allow(/POST \/auth\/register -> 409$/);
    const taken = await createUser('alice');

    await page.goto('/register');
    await fillRegisterForm(page, { ...newUser('bob'), username: taken.username });

    await expect(page.getByText('This username is already taken')).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });

  test('invalid input is reported without a request', async ({ page }) => {
    let sent = false;
    page.on('request', (request) => {
      if (request.url() === `${API_URL}/auth/register`) sent = true;
    });

    await page.goto('/register');
    await fillRegisterForm(page, {
      username: 'ab',
      email: 'nope',
      displayName: null,
      password: '123',
    });

    await expect(page.getByText(/username that is at least 3/)).toBeVisible();
    await expect(page.getByText('Please provide a valid email address')).toBeVisible();
    await expect(page.getByText(/password that is at least 12/)).toBeVisible();
    expect(sent, 'POST /auth/register was sent').toBe(false);
  });

  test('a common password is refused on its field', async ({ page, errors, newUser }) => {
    errors.allow(/^\[page\] POST \/auth\/register -> 422$/);

    await page.goto('/register');
    // It meets every rule the app checks; only the API knows it is a common word with additions.
    await fillRegisterForm(page, { ...newUser('alice'), password: 'Password-2024!' });

    await expect(page.getByLabel('Password', { exact: true })).toHaveAccessibleDescription(
      'This password is too common, please choose another one',
    );
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe('session', () => {
  test('logging in sets an HttpOnly, SameSite=Strict refresh cookie for /auth', async ({
    page,
    context,
    createUser,
  }) => {
    const user = await createUser('alice');

    await page.goto('/login');
    await fillLoginForm(page, user.username, user.password);
    await expectWelcome(page, user);

    const cookie = await refreshCookie(context);
    expect(cookie, 'no refreshToken cookie').toBeDefined();
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/auth' });
    // JWT_REFRESH_TOKEN_EXPIRES_IN_DAYS: 7 in .env.example and in CI.
    expect(cookie!.expires * 1000).toBeGreaterThan(Date.now() + 24 * 60 * 60 * 1000);
  });

  test('a reload keeps the session', async ({ createUser, pageFor }) => {
    const user = await createUser('alice');
    const page = await pageFor(user);

    await page.goto('/settings/profile');
    await expectProfile(page, user);
    await page.reload();
    await expectProfile(page, user);
  });

  test('two tabs refreshing at the same time both stay signed in', async ({
    createUser,
    pageFor,
    errors,
  }) => {
    const user = await createUser('alice');
    const first = await pageFor(user, 'tab 1');
    const second = await first.context().newPage();
    errors.watch(second, 'tab 2');

    // Both tabs start without an access token, so both refresh at once. The API rotates the
    // refresh token on every use, so without the Web Lock one of them would be signed out.
    await Promise.all([first.goto('/settings/profile'), second.goto('/settings/profile')]);

    await expectProfile(first, user);
    await expectProfile(second, user);
  });

  test('logging out asks first, then returns home and clears the refresh cookie', async ({
    createUser,
    pageFor,
  }) => {
    const user = await createUser('alice');
    const page = await pageFor(user);
    await page.goto('/settings/profile');
    await expectProfile(page, user);
    expect(await refreshCookie(page.context())).toBeDefined();
    const logOut = page.getByRole('banner').getByRole('button', { name: 'Log out' });
    const dialog = page.getByRole('dialog', { name: 'Do you want to log out?' });

    await logOut.click();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/settings\/profile$/);
    await expectProfile(page, user);

    await logOut.click();
    await dialog.getByRole('button', { name: 'Log out' }).click();

    await expect(page.getByRole('link', { name: 'Register' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(await refreshCookie(page.context())).toBeUndefined();
  });
});
