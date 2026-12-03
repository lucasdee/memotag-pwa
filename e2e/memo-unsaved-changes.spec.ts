import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import {
  contentEditor,
  expectNoDialog,
  gotoMemos,
  memoContent,
  openEditor,
  typeContent,
} from './support/memos';

const TITLE = 'Groceries';

const unsavedDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Discard unsaved changes?' });

test.describe('the memo editor', () => {
  test('asks before the browser’s Back button discards an edit', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);

    await typeContent(page, 'Milk and eggs');
    await page.goBack();

    const dialog = unsavedDialog(page);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}/edit$`));
    await expect(contentEditor(page)).toHaveText('Milk and eggs');

    await page.goBack();
    await unsavedDialog(page).getByRole('button', { name: 'Discard changes' }).click();

    await expect(page.getByRole('heading', { name: 'My memos' })).toBeVisible();
    await page.goto(`/memos/${memo.uuid}`);
    await expect(memoContent(page)).toHaveText('Milk');
  });

  test('lets the user leave at once when nothing was changed', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const memo = await (
      await apiAs(request, alice)
    ).createMemo({
      title: TITLE,
      content: '# Shopping\n\n- *Milk*\n- **Eggs**',
    });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await expect(contentEditor(page)).toContainText('Shopping');

    await page.getByRole('link', { name: 'Back to memo' }).click();

    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expectNoDialog(page);
  });

  test('does not ask after saving', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);

    await typeContent(page, 'Bread');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expectNoDialog(page);
  });

  test('has the browser ask before closing the tab with an edit', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');

    const prompt = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await prompt;

    expect(dialog.type()).toBe('beforeunload');
    await dialog.accept();
  });
});

test.describe('logging out', () => {
  test('asks first with unsaved changes, and keeps them on Keep editing', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    const logOut = page.getByRole('button', { name: 'Log out' });

    await logOut.click();
    const dialog = unsavedDialog(page);
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}/edit$`));
    await expect(contentEditor(page)).toHaveText('Milk and eggs');

    await logOut.click();
    await dialog.getByRole('button', { name: 'Discard and log out' }).click();

    await expect(page.getByRole('link', { name: 'Register' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('a new memo', () => {
  test('asks before the top bar discards what was entered', async ({ createUser, pageFor }) => {
    const alice = await createUser('alice');
    const page = await pageFor(alice);
    await gotoMemos(page);
    await page.goto('/memos/new');
    await expect(page.getByRole('heading', { name: 'New memo' })).toBeVisible();

    await page.getByLabel('Title').fill('Draft');
    await typeContent(page, 'Half a thought');
    await page.getByRole('link', { name: 'Memos' }).click();

    const dialog = unsavedDialog(page);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expectNoDialog(page);
    await expect(page.getByLabel('Title')).toHaveValue('Draft');

    await page.getByRole('link', { name: 'Cancel' }).click();
    await unsavedDialog(page).getByRole('button', { name: 'Discard changes' }).click();

    await expect(page).toHaveURL(/\/memos$/);
    await expect(page.getByText('No memos yet')).toBeVisible();
  });
});
