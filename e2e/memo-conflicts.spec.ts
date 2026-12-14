import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import {
  contentEditor,
  createdBy,
  gotoMemos,
  memoContent,
  openEditor,
  typeContent,
} from './support/memos';

const TITLE = 'Groceries';

const conflictAlert = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'This memo was changed elsewhere' });

test.describe('saving a memo someone else changed meanwhile', () => {
  test('keeps the edit and saves it over the other version on request', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    errors.allow(/PATCH \/memos\/\S+ -> 409$/);
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    await api.updateMemo(memo, { content: 'Bread' });

    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(conflictAlert(page)).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await conflictAlert(page).getByRole('button', { name: 'Save mine anyway' }).click();
    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');
  });

  test('loads the other version instead, dropping the edit', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    errors.allow(/PATCH \/memos\/\S+ -> 409$/);
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    await api.updateMemo(memo, { content: 'Bread' });

    await page.getByRole('button', { name: 'Save changes' }).click();
    await conflictAlert(page).getByRole('button', { name: 'Load their version' }).click();

    await expect(conflictAlert(page)).toHaveCount(0);
    await expect(contentEditor(page)).toHaveText('Bread');
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(memoContent(page)).toHaveText('Bread');
  });

  test('keeps both versions by saving the edit as a new memo', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    errors.allow(/PATCH \/memos\/\S+ -> 409$/);
    const alice = await createUser('alice');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    await api.updateMemo(memo, { content: 'Bread' });

    await page.getByRole('button', { name: 'Save changes' }).click();
    await conflictAlert(page).getByRole('button', { name: 'Save as a new memo' }).click();

    await expect(
      page.getByText(`Saved your changes as a new memo, “${TITLE} (copy)”`),
    ).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');
    await expect(page).not.toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await gotoMemos(page);
    await expect(page.getByRole('article', { name: TITLE, exact: true })).toBeVisible();
    await expect(page.getByRole('article', { name: `${TITLE} (copy)` })).toBeVisible();
  });
});

test.describe('saving a memo the user may no longer edit', () => {
  test('keeps the edit and saves it as a new memo', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    errors.allow(/PATCH \/memos\/\S+ -> 403$/);
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    await api.assign(memo, bob, 'MOD');
    const page = await pageFor(bob);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    await api.removeAssignment(memo, bob);
    await api.assign(memo, bob, 'USER');

    await page.getByRole('button', { name: 'Save changes' }).click();

    const locked = page
      .getByRole('alert')
      .filter({ hasText: 'Your changes can’t be saved to this memo any more' });
    await expect(locked).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await locked.getByRole('button', { name: 'Save as a new memo' }).click();

    await expect(
      page.getByText(`Saved your changes as a new memo, “${TITLE} (copy)”`),
    ).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');
    await expect(createdBy(page, 'You')).toBeVisible();
  });
});
