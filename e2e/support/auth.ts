import { expect, type BrowserContext, type Page } from '@playwright/test';
import { API_URL } from './api';
import { shownName, type TestUser } from './users';

/** Waits for the Welcome page, where signing in lands unless another page was asked for. */
export const expectWelcome = async (page: Page, user: TestUser) => {
  await expect(
    page.getByRole('heading', { name: `Welcome, ${shownName(user)}!`, exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
};

/** Fills in the registration form, which must be open, and submits it unless `submit` is false. */
export const fillRegisterForm = async (page: Page, user: TestUser, { submit = true } = {}) => {
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Email').fill(user.email);
  if (user.displayName) await page.getByLabel('Display name (optional)').fill(user.displayName);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password').fill(user.password);
  if (submit) await page.getByRole('button', { name: 'Create account' }).click();
};

/** Fills in and submits the login form, which must be open. */
export const fillLoginForm = async (page: Page, username: string, password: string) => {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
};

/** The refresh-token cookie. Its Path is /auth, so it is only visible for URLs below it. */
export const refreshCookie = async (context: BrowserContext) =>
  (await context.cookies(`${API_URL}/auth`)).find((cookie) => cookie.name === 'refreshToken');
