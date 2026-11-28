import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { fillLoginForm } from './support/auth';
import { assigneeUsernames, card, gotoMemos, openMemoPage } from './support/memos';

const NOTICE = 'Your account and your memos have been deleted.';
const NO_ACCESS = 'This memo doesn’t exist, or you don’t have access to it.';

/** Opens the profile page's "Delete account" dialog. */
const openDeleteDialog = async (page: Page) => {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
  return dialog;
};

/** Opens the dialog, enters the password and confirms. Returns the dialog. */
const deleteAccountInUi = async (page: Page, password: string) => {
  const dialog = await openDeleteDialog(page);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  return dialog;
};

test.describe('the delete dialog', () => {
  test('says what is deleted, and needs your password', async ({ createUser, pageFor }) => {
    const page = await pageFor(await createUser('alice'));

    const dialog = await openDeleteDialog(page);
    await expect(
      dialog.getByText('the memos you wrote, for everyone they are shared with,'),
    ).toBeVisible();
    await expect(dialog.getByText('This can’t be undone.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Delete account' })).toBeDisabled();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('a wrong password keeps the account and its memos', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    errors.allow(/^\[alice\] DELETE \/users\/me -> 403$/);
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createMemo({ title: 'Groceries', content: 'Milk' });
    const page = await pageFor(alice, 'alice');

    const dialog = await deleteAccountInUi(page, 'not-my-password');

    await expect(dialog.getByRole('alert').getByText('Incorrect password')).toBeVisible();
    await expect(page).toHaveURL(/\/profile$/);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await gotoMemos(page);
    await expect(card(page, 'Groceries')).toBeVisible();
  });
});

test.describe('deleting your account', () => {
  test('signs you out for good', async ({ errors, createUser, pageFor }) => {
    errors.allow(/POST \/auth\/login -> 401$/);
    const alice = await createUser('alice');
    const page = await pageFor(alice);

    await deleteAccountInUi(page, alice.password);

    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

    // A reload starts without a session: the refresh cookie went with the account.
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await fillLoginForm(page, alice.username, alice.password);
    await expect(page.getByText('Invalid username or password.')).toBeVisible();
  });

  test('removes your memos and the shares you made, for everyone', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    const [alice, bob, carol] = await Promise.all(
      ['alice', 'bob', 'carol'].map((key) => createUser(key)),
    );
    // Alice writes a memo and shares it with Bob. Bob writes one and makes Alice one of its
    // ADMINs, and Alice shares Bob's memo with Carol.
    const aliceApi = await apiAs(request, alice);
    const bobApi = await apiAs(request, bob);
    const aliceMemo = await aliceApi.createMemo({ title: 'Alice’s memo', content: 'Hers' });
    await aliceApi.assign(aliceMemo, bob, 'USER');
    const bobMemo = await bobApi.createMemo({ title: 'Bob’s memo', content: 'His' });
    await bobApi.assign(bobMemo, alice, 'ADMIN');
    await aliceApi.assign(bobMemo, carol, 'USER');
    // Bob opens the address of Alice's memo once it is gone.
    errors.allow(new RegExp(`^\\[bob\\] GET /memos/${aliceMemo.uuid} -> 403$`));

    const bobPage = await pageFor(bob, 'bob');
    const carolPage = await pageFor(carol, 'carol');
    await gotoMemos(bobPage);
    await expect(bobPage.getByRole('article')).toHaveCount(2);
    await gotoMemos(carolPage);
    await expect(card(carolPage, 'Bob’s memo')).toBeVisible();

    const page = await pageFor(alice, 'alice');
    await deleteAccountInUi(page, alice.password);
    await expect(page.getByText(NOTICE)).toBeVisible();

    // Bob keeps his own memo, now shared with nobody: Alice's assignment and the share she
    // made to Carol are gone. Alice's memo is gone for him.
    await gotoMemos(bobPage);
    await expect(bobPage.getByRole('article')).toHaveCount(1);
    await expect(card(bobPage, 'Bob’s memo')).toBeVisible();
    const list = await openMemoPage(bobPage, bobMemo.uuid);
    expect(await assigneeUsernames(list)).toEqual([bob.username]);
    await bobPage.goto(`/memos/${aliceMemo.uuid}`);
    await expect(bobPage.getByText(NO_ACCESS)).toBeVisible();

    // Carol had Bob's memo only through Alice.
    await gotoMemos(carolPage);
    await expect(carolPage.getByText('No memos yet')).toBeVisible();
  });
});
