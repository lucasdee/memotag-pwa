import { expect, test } from './fixtures';
import { apiAs } from './support/api';
import { addTag, card, cardTags, expectNoDialog, memoContent } from './support/memos';
import type { Page } from '@playwright/test';

const DESCRIPTION = 'Description (optional)';

/** Opens the shopping lists page and waits until the lists have loaded. */
const gotoLists = async (page: Page) => {
  await page.goto('/shopping-lists');
  await expect(page.getByRole('heading', { name: 'Shopping lists' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Loading shopping lists' })).toHaveCount(0);
};

/** The titles of the lists shown, in order. */
const listedTitles = (page: Page) => page.getByRole('article').getByRole('heading');

test('a new list, created from the Shopping link, opens with its description and tags', async ({
  createUser,
  pageFor,
}) => {
  const page = await pageFor(await createUser('alice'));
  await page.goto('/settings/profile');

  await page.getByRole('link', { name: 'Shopping', exact: true }).click();
  await expect(page.getByText('No shopping lists yet')).toBeVisible();
  await page.getByRole('link', { name: 'New list' }).click();
  await page.getByLabel('Title').fill('Weekend groceries');
  await page.getByRole('textbox', { name: DESCRIPTION }).click();
  await page.keyboard.type('For the trip');
  await addTag(page, 'Home');
  await page.getByRole('button', { name: 'Create list' }).click();

  await expect(page.getByText('Created “Weekend groceries”')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekend groceries', level: 1 })).toBeVisible();
  await expect(memoContent(page)).toHaveText('For the trip');
  await expect(page.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveText(['home']);

  await page.getByRole('link', { name: 'Back to shopping lists' }).click();
  await expect(card(page, 'Weekend groceries')).toBeVisible();
  await expect(cardTags(page, 'Weekend groceries')).toHaveText(['home']);
});

test('the author edits a list, then deletes it', async ({ request, createUser, pageFor }) => {
  const alice = await createUser('alice');
  const list = await (await apiAs(request, alice)).createList({ title: 'Groceries' });
  const page = await pageFor(alice);
  await page.goto(`/shopping-lists/${list.uuid}`);

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Title').fill('Party groceries');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByText('Saved “Party groceries”')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Party groceries', level: 1 })).toBeVisible();
  await expect(page.getByText(/^Modified /)).toContainText('by You');

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText('Deleted “Party groceries”')).toBeVisible();
  await expect(page).toHaveURL(/\/shopping-lists$/);
  await expect(page.getByText('No shopping lists yet')).toBeVisible();
});

test('a list shared as USER is read-only, and leaving it removes it from the lists', async ({
  request,
  createUser,
  pageFor,
}) => {
  const [alice, bob] = await Promise.all([createUser('alice'), createUser('bob')]);
  const api = await apiAs(request, alice);
  const list = await api.createList({ title: 'Shared groceries', tags: ['home'] });
  await api.assignList(list, bob, 'USER');
  const page = await pageFor(bob);

  await gotoLists(page);
  await expect(card(page, 'Shared groceries').getByText('Your role: USER')).toBeVisible();
  await card(page, 'Shared groceries').getByRole('link', { name: 'Shared groceries' }).click();

  await expect(page.getByRole('heading', { name: 'Shared groceries', level: 1 })).toBeVisible();
  for (const name of ['Edit', 'Assign', 'Delete']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();

  await expect(page.getByText('You left “Shared groceries”')).toBeVisible();
  await expectNoDialog(page);
  await expect(page.getByText('No shopping lists yet')).toBeVisible();
});

test('the lists are searched by title, item names and tags, kept in the address', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const api = await apiAs(request, alice);
  // Created one after another, so the newest is listed first.
  await api.createList({ title: 'Weekly food', tags: ['home', 'shop'] });
  await api.createList({ title: 'Garden food', tags: ['home'] });
  const office = await api.createList({ title: 'Office supplies', tags: ['shop'] });
  // Found by an item's name.
  await api.addItem(office, { name: 'Food for the plants' });
  const page = await pageFor(alice);
  await gotoLists(page);

  await page.getByRole('combobox', { name: 'Search titles and items' }).fill('food');

  await expect(listedTitles(page)).toHaveText(['Office supplies', 'Garden food', 'Weekly food']);
  await expect(page).toHaveURL(/\/shopping-lists\?q=food$/);
  // Closes the title suggestions, which cover the tags.
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Filter by tags/ }).click();
  await page.getByRole('combobox', { name: 'Tags' }).click();
  await page.getByRole('option', { name: 'shop 2 lists' }).click();

  await expect(listedTitles(page)).toHaveText(['Office supplies', 'Weekly food']);
  await page.reload();
  await expect(listedTitles(page)).toHaveText(['Office supplies', 'Weekly food']);
});
