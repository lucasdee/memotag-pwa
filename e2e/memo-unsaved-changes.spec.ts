import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { fillLoginForm } from './support/auth';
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

const restoredNotice = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Restored changes you hadn’t saved' });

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

  test('keeps an edit across a reload, then saves it', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');

    // The browser still asks first, in case storage was unavailable; leave anyway.
    page.once('dialog', (dialog) => void dialog.accept());
    await page.reload();

    await expect(restoredNotice(page)).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');

    await page.goto(`/memos/${memo.uuid}/edit`);
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await expect(restoredNotice(page)).toHaveCount(0);
  });

  test('offers an edit again after the tab was closed', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');

    const context = page.context();
    await page.close();
    const again = await context.newPage();
    errors.watch(again, 'alice again');
    await again.goto(`/memos/${memo.uuid}/edit`);

    await expect(restoredNotice(again)).toBeVisible();
    await expect(contentEditor(again)).toHaveText('Milk and eggs');
  });

  test('keeps an edit when refreshing the memo fails', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    errors.allow(/GET \/memos\/\S+ -> 500$/);
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    // Fast-forwarded below, so the memo counts as stale and is refetched on reconnecting.
    await page.clock.install();
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    await page.route(new RegExp(`/memos/${memo.uuid}$`), (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 500, json: { message: 'Internal server error' } })
        : route.fallback(),
    );

    await page.clock.fastForward('00:31');
    await page.context().setOffline(true);
    await page.context().setOffline(false);

    await expect(page.getByText('Could not refresh the memo', { exact: false })).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await page.unroute(new RegExp(`/memos/${memo.uuid}$`));
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');
  });

  test('keeps an edit while the connection drops and comes back, then saves it', async ({
    request,
    createUser,
    pageFor,
    errors,
  }) => {
    // The save tried while offline never reaches the API.
    errors.allow(/request failed: PATCH \S+\/memos\/\S+ net::ERR_INTERNET_DISCONNECTED$/);
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');
    const offline = page.getByRole('alert').filter({ hasText: 'You’re offline.' });

    await page.context().setOffline(true);
    await expect(offline).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Cannot reach the server.', { exact: false })).toBeVisible();

    await page.context().setOffline(false);
    await expect(offline).toHaveCount(0);
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(memoContent(page)).toHaveText('Milk and eggs');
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

test.describe('when the session expires', () => {
  test('a save that finds it over keeps the changes, restored after logging in again', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await typeContent(page, 'Milk and eggs');

    // The session ends: no refresh cookie, and the API turns down the access token once.
    errors.allow(new RegExp(`^\\[${alice.username}\\] PATCH /memos/${memo.uuid} -> 401$`));
    await page.context().clearCookies();
    let turnedDown = false;
    await page.route(`**/memos/${memo.uuid}`, (route) => {
      if (route.request().method() !== 'PATCH' || turnedDown) return route.fallback();
      turnedDown = true;
      return route.fulfill({ status: 401, json: { message: 'Token expired' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText('Your session has expired. Please log in again.')).toBeVisible();
    await fillLoginForm(page, alice.username, alice.password);

    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}/edit$`));
    await expect(restoredNotice(page)).toBeVisible();
    await expect(contentEditor(page)).toHaveText('Milk and eggs');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(memoContent(page)).toHaveText('Milk and eggs');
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
