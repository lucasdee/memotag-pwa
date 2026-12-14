import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import {
  addTag,
  card,
  cardTags,
  contentEditor,
  createdBy,
  gotoMemos,
  NO_ACCESS,
  openEditor,
  openMemoPage,
  typeContent,
  updatedBy,
} from './support/memos';

const TITLE = 'Groceries';
const NO_MEMOS = 'No memos yet';

const deleteButton = (page: Page) => page.getByRole('button', { name: 'Delete' });

test.describe('the author', () => {
  test('sees that they wrote the memo, with Edit and Delete', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);

    await gotoMemos(page);
    const memoCard = card(page, TITLE);
    await expect(createdBy(memoCard, 'You')).toBeVisible();
    await expect(updatedBy(memoCard, 'You')).toHaveCount(0);
    await expect(memoCard.getByText(/^Your role/)).toHaveCount(0);
    await expect(memoCard.getByRole('link', { name: 'Edit', exact: true })).toBeVisible();
    await expect(memoCard.getByRole('button', { name: 'Delete' })).toBeVisible();
    await expect(memoCard.getByRole('link', { name: TITLE })).toHaveAttribute(
      'href',
      `/memos/${memo.uuid}`,
    );
  });

  test('Cancel in the delete dialog keeps the memo', async ({ request, createUser, pageFor }) => {
    const alice = await createUser('alice');
    const memo = await (await apiAs(request, alice)).createMemo({ title: TITLE, content: 'Milk' });
    const page = await pageFor(alice);
    await openMemoPage(page, memo.uuid);
    await expect(createdBy(page, 'You')).toBeVisible();

    await deleteButton(page).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(`Delete “${TITLE}”?`)).toBeVisible();
    await expect(dialog.getByText(/deleted for everyone it is shared with/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: TITLE, level: 1 })).toBeVisible();
    await gotoMemos(page);
    await expect(card(page, TITLE)).toBeVisible();
  });

  test('deleting from the memo’s page removes it for everyone it is shared with', async ({
    request,
    errors,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const carol = await createUser('carol');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    await api.assign(memo, bob, 'MOD');
    await api.assign(memo, carol, 'USER');
    // Bob opens the deleted memo's address at the end.
    errors.allow(new RegExp(`^\\[bob\\] GET /memos/${memo.uuid} -> 403$`));

    const page = await pageFor(alice, 'alice');
    await openMemoPage(page, memo.uuid);
    // The editor has no Delete: it is on the memo's page.
    await page.getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Edit memo' })).toBeVisible();
    await expect(deleteButton(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Back to memo' }).click();
    await deleteButton(page).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText(`Deleted “${TITLE}”`)).toBeVisible();
    await expect(page).toHaveURL(/\/memos$/);
    await expect(page.getByText(NO_MEMOS)).toBeVisible();

    const bobPage = await pageFor(bob, 'bob');
    const carolPage = await pageFor(carol, 'carol');
    for (const other of [bobPage, carolPage]) {
      await gotoMemos(other);
      await expect(other.getByText(NO_MEMOS)).toBeVisible();
    }

    await bobPage.goto(`/memos/${memo.uuid}`);
    await expect(bobPage.getByText(NO_ACCESS)).toBeVisible();
  });
});

test.describe('a MOD', () => {
  test('sees who wrote the memo, with Edit but no Delete', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const api = await apiAs(request, alice);
    await api.assign(await api.createMemo({ title: TITLE, content: 'Milk' }), bob, 'MOD');
    const page = await pageFor(bob);

    await gotoMemos(page);
    const memoCard = card(page, TITLE);
    await expect(createdBy(memoCard, alice)).toBeVisible();
    await expect(memoCard.getByText('Your role: MOD')).toBeVisible();
    await expect(memoCard.getByRole('link', { name: 'Edit', exact: true })).toBeVisible();
    await expect(memoCard.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  });

  test('edits the content and tags, which the author then sees', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const bob = await createUser('bob');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk', tags: ['home'] });
    await api.assign(memo, bob, 'MOD');

    const page = await pageFor(bob, 'bob');
    await gotoMemos(page);
    await openEditor(page, TITLE);
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}/edit$`));
    // The editor leaves out the memo's details, which its page shows.
    await expect(page.getByText(/^Created /)).toHaveCount(0);
    await expect(deleteButton(page)).toHaveCount(0);
    await expect(page.getByLabel('Title')).toHaveValue(TITLE);

    await typeContent(page, 'Edited by Bob');
    await addTag(page, 'Shared');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByText(`Saved “${TITLE}”`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.getByText('Edited by Bob')).toBeVisible();
    await expect(updatedBy(page, 'You')).toBeVisible();
    await gotoMemos(page);
    await expect(card(page, TITLE).getByText('Edited by Bob')).toBeVisible();
    // The list leaves out who last edited a memo.
    await expect(card(page, TITLE).getByText(/^Modified /)).toHaveCount(0);
    await expect(cardTags(page, TITLE)).toHaveText(['home', 'shared']);

    const alicePage = await pageFor(alice, 'alice');
    await openMemoPage(alicePage, memo.uuid);
    await expect(createdBy(alicePage, 'You')).toBeVisible();
    await expect(updatedBy(alicePage, bob)).toBeVisible();
    await gotoMemos(alicePage);
    await openEditor(alicePage, TITLE);
    await expect(contentEditor(alicePage)).toHaveText('Edited by Bob');
  });
});

test.describe('a USER', () => {
  test('sees who wrote the memo, with no actions, and opens it read-only', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const carol = await createUser('carol');
    const api = await apiAs(request, alice);
    const memo = await api.createMemo({ title: TITLE, content: 'Milk' });
    await api.assign(memo, carol, 'USER');
    const page = await pageFor(carol);

    await gotoMemos(page);
    const memoCard = card(page, TITLE);
    await expect(createdBy(memoCard, alice)).toBeVisible();
    await expect(memoCard.getByText('Your role: USER')).toBeVisible();
    await expect(memoCard.getByRole('button')).toHaveCount(0);
    await expect(memoCard.getByRole('link', { name: 'Edit', exact: true })).toHaveCount(0);

    await memoCard.getByRole('link', { name: TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(createdBy(page, alice)).toBeVisible();
    await expect(page.getByText('Milk')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Edit', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Assign', exact: true })).toHaveCount(0);
    await expect(deleteButton(page)).toHaveCount(0);

    // The editor's address sends them back to the memo.
    await page.goto(`/memos/${memo.uuid}/edit`);
    await expect(page).toHaveURL(new RegExp(`/memos/${memo.uuid}$`));
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
  });
});

test.describe('an ADMIN who isn’t the author', () => {
  test('can edit the memo and delete it from its card', async ({
    request,
    createUser,
    pageFor,
  }) => {
    const alice = await createUser('alice');
    const dave = await createUser('dave');
    const api = await apiAs(request, alice);
    await api.assign(await api.createMemo({ title: TITLE, content: 'Milk' }), dave, 'ADMIN');

    const page = await pageFor(dave, 'dave');
    await gotoMemos(page);
    const memoCard = card(page, TITLE);
    await expect(createdBy(memoCard, alice)).toBeVisible();
    await expect(memoCard.getByText('Your role: ADMIN')).toBeVisible();
    await expect(memoCard.getByRole('link', { name: 'Edit', exact: true })).toBeVisible();

    await memoCard.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(`Deleted “${TITLE}”`)).toBeVisible();
    await expect(page.getByText(NO_MEMOS)).toBeVisible();

    const alicePage = await pageFor(alice, 'alice');
    await gotoMemos(alicePage);
    await expect(alicePage.getByText(NO_MEMOS)).toBeVisible();
  });
});
