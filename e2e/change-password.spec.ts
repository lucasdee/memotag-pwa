import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { changePassword, login } from './support/api';
import { fillLoginForm } from './support/auth';
import { passwordChangedEmail } from './support/mail';
import { shownName, type RegisteredUser } from './support/users';

const SIGNED_OUT_OTHERS =
  'Your password has been changed, and your other devices have been signed out.';

/** A new password that meets the rules, made from the user's own. */
const newPasswordOf = (user: RegisteredUser) => `${user.password}-New2`;

/** Waits for Settings > Profile, which shows the user's name. */
const expectProfile = async (page: Page, user: RegisteredUser) => {
  await expect(page.getByRole('heading', { name: shownName(user), level: 2 })).toBeVisible();
};

/** Opens Settings > Profile, changes the password in its dialog, and returns the dialog. */
const changeInUi = async (
  page: Page,
  current: string,
  next: string,
  { signOutOthers = true } = {},
) => {
  await page.goto('/settings/profile');
  await page.getByRole('button', { name: 'Change password' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Change your password' })).toBeVisible();
  await dialog.getByLabel('Current password').fill(current);
  await dialog.getByLabel('New password', { exact: true }).fill(next);
  await dialog.getByLabel('Confirm new password').fill(next);
  if (!signOutOthers) {
    await dialog.getByRole('checkbox', { name: 'Sign out other devices' }).uncheck();
  }
  await dialog.getByRole('button', { name: 'Change password' }).click();
  return dialog;
};

test.describe('changing your password', () => {
  // The fixture deletes users with the passwords they were created with, so each test that
  // changes one changes it back, also when it fails; nothing happens if it never changed.
  test('signs out your other devices, but not this browser', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    errors.allow(/^\[phone\] POST \/auth\/login -> 401$/);
    const alice = await createUser('alice');
    const next = newPasswordOf(alice);
    const phone = await pageFor(alice, 'phone');
    await phone.goto('/settings/profile');
    await expectProfile(phone, alice);
    const page = await pageFor(alice, 'laptop');

    try {
      const dialog = await changeInUi(page, alice.password, next);
      await expect(page.getByText(SIGNED_OUT_OTHERS)).toBeVisible();
      await expect(dialog).toHaveCount(0);

      await test.step('the account is told by email', async () => {
        const { text } = await passwordChangedEmail(alice.email);
        expect(text).toContain('Your other devices were signed out.');
        expect(text).toContain('reply to this email');
      });

      await test.step('another tab of this browser stays signed in', async () => {
        const tab = await page.context().newPage();
        errors.watch(tab, 'laptop tab');
        await tab.goto('/settings/profile');
        await expectProfile(tab, alice);
      });

      await test.step('the other device has to log in again, with the new password', async () => {
        await phone.reload();
        await expect(phone).toHaveURL(/\/login$/);
        await fillLoginForm(phone, alice.username, alice.password);
        await expect(phone.getByText('Invalid username or password.')).toBeVisible();
        await fillLoginForm(phone, alice.username, next);
        await expect(phone).toHaveURL(/\/settings\/profile$/);
        await expectProfile(phone, alice);
      });
    } finally {
      await changePassword(request, { ...alice, password: next }, alice.password);
    }
  });

  test('keeps your other devices signed in when you choose so', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const next = newPasswordOf(alice);
    const phone = await pageFor(alice, 'phone');
    await phone.goto('/settings/profile');
    await expectProfile(phone, alice);
    const page = await pageFor(alice, 'laptop');

    try {
      await changeInUi(page, alice.password, next, { signOutOthers: false });
      await expect(page.getByText('Your password has been changed.')).toBeVisible();
      expect((await passwordChangedEmail(alice.email)).text).toContain(
        'Your other devices stay signed in.',
      );

      await phone.reload();
      await expectProfile(phone, alice);
      expect(await login(request, { ...alice, password: next })).not.toBeNull();
    } finally {
      await changePassword(request, { ...alice, password: next }, alice.password);
    }
  });

  test('a wrong current password shows on its field and changes nothing', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    errors.allow(/^\[alice\] PUT \/auth\/password -> 403$/);
    const alice = await createUser('alice');
    const page = await pageFor(alice, 'alice');

    const dialog = await changeInUi(page, 'Not-My-Password-1', newPasswordOf(alice));

    await expect(dialog.getByLabel('Current password')).toHaveAccessibleDescription(
      'Incorrect password',
    );
    expect(await login(request, alice)).not.toBeNull();
  });
});
