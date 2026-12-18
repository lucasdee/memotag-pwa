import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** A button of the Language switch, by the switch's name in the language shown. */
const languageButton = (page: Page, switchName: 'Language' | 'Język', name: string) =>
  page.getByRole('group', { name: switchName }).getByRole('button', { name, exact: true });

const pageLanguage = (page: Page) => page.locator('html').getAttribute('lang');

test.describe('language', () => {
  test('is picked on the Local tab, translates the app, and is remembered', async ({
    createUser,
    pageFor,
  }) => {
    const page = await pageFor(await createUser('alice'));
    await page.goto('/settings/local');
    await expect(languageButton(page, 'Language', 'System')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await pageLanguage(page)).toBe('en');

    await languageButton(page, 'Language', 'Polski').click();

    await expect(page.getByRole('heading', { name: 'Ustawienia' })).toBeVisible();
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Notatki' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible();
    expect(await pageLanguage(page)).toBe('pl');

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Ustawienia' })).toBeVisible();
    await expect(languageButton(page, 'Język', 'Polski')).toHaveAttribute('aria-pressed', 'true');

    await nav.getByRole('link', { name: 'Notatki' }).click();
    await expect(page.getByRole('heading', { name: 'Moje notatki' })).toBeVisible();
    await expect(page.getByText('Nie masz jeszcze notatek')).toBeVisible();

    await page.goto('/settings/local');
    await languageButton(page, 'Język', 'English').click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    expect(await pageLanguage(page)).toBe('en');
  });

  test.describe('in a browser that prefers Polish', () => {
    test.use({ locale: 'pl-PL' });

    test('is Polish from the start, errors included', async ({ createUser, pageFor, errors }) => {
      const alice = await createUser('alice');
      errors.allow(/POST \/auth\/login -> 401$/);
      const page = await pageFor(null);

      await page.goto('/');
      await expect(page.getByText('Pisz notatki w Markdownie')).toBeVisible();
      expect(await pageLanguage(page)).toBe('pl');
      await page.getByRole('link', { name: 'Zaloguj się' }).click();
      await expect(page.getByRole('heading', { name: 'Logowanie' })).toBeVisible();

      await page.getByLabel('Nazwa użytkownika').fill(alice.username);
      await page.getByLabel('Hasło').fill('not-the-password');
      await page.getByRole('button', { name: 'Zaloguj się' }).click();

      await expect(page.getByRole('alert')).toHaveText(
        'Nieprawidłowa nazwa użytkownika lub hasło.',
      );
    });

    test('fits the longer Polish links in the app bar on the narrowest screen with them', async ({
      createUser,
      pageFor,
    }) => {
      const page = await pageFor(await createUser('alice'));
      await page.setViewportSize({ width: 900, height: 740 });
      await page.goto('/settings/profile');

      await expect(page.getByRole('button', { name: 'Wyloguj się' })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      // Nothing scrolls sideways, and no label wraps onto a second line.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0);
      expect(await page.getByRole('banner').evaluate((bar) => bar.clientHeight)).toBe(64);
    });

    test('words the API’s errors in Polish', async ({ createUser, pageFor, errors }) => {
      errors.allow(/^\[alice\] DELETE \/users\/me -> 403$/);
      const page = await pageFor(await createUser('alice'), 'alice');
      await page.goto('/settings/profile');

      await page.getByRole('button', { name: 'Usuń konto' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Hasło').fill('not-the-password');
      await dialog.getByRole('button', { name: 'Usuń konto' }).click();

      await expect(dialog.getByRole('alert')).toHaveText('Nieprawidłowe hasło');
    });
  });
});
