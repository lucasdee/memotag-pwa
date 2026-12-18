import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs, getSettings } from './support/api';
import { expectNoDialog } from './support/memos';

/** A price as the app writes it in the browser's language (playwright.config.ts: en-US). */
const price = (major: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(major);

const items = (page: Page) => page.getByRole('region', { name: 'Items' });
const addField = (page: Page) => page.getByRole('combobox', { name: 'Add an item' });

/** Opens an item's menu and picks one of its entries. */
const fromMenu = async (page: Page, item: string, entry: string) => {
  await page.getByRole('button', { name: `More actions for ${item}` }).click();
  await page.getByRole('menuitem', { name: entry }).click();
};

test('an editor adds items, prices them for a total, and deletes one', async ({
  request,
  createUser,
  pageFor,
}) => {
  const { currency } = await getSettings(request);
  const alice = await createUser('alice');
  const list = await (await apiAs(request, alice)).createList({ title: 'Groceries' });
  const page = await pageFor(alice);
  await page.goto(`/shopping-lists/${list.uuid}`);
  await expect(items(page).getByText('No items yet.')).toBeVisible();

  await addField(page).fill('Eggs');
  await page.keyboard.press('Enter');
  await expect(items(page).getByRole('checkbox', { name: 'Eggs' })).toBeAttached();
  await addField(page).fill('Tofu');
  await page.getByRole('option', { name: 'Add “Tofu” and save it to My products' }).click();
  await expect(items(page).getByRole('checkbox', { name: 'Tofu' })).toBeAttached();
  await expect(addField(page)).toHaveValue('');

  await fromMenu(page, 'Eggs', 'Edit');
  const dialog = page.getByRole('dialog', { name: 'Edit “Eggs”' });
  await dialog.getByLabel('Quantity').fill('10');
  await dialog.getByLabel('Price').fill('12,5');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectNoDialog(page);

  await expect(items(page).getByRole('checkbox', { name: 'Eggs' })).toHaveAccessibleDescription(
    '10',
  );
  await expect(
    items(page).getByText(`0 of 2 checked · Total: ${price(12.5, currency)}`),
  ).toBeVisible();

  await fromMenu(page, 'Tofu', 'Delete');
  await expect(items(page).getByRole('checkbox', { name: 'Tofu' })).toHaveCount(0);
  await page.reload();
  await expect(items(page).getByRole('checkbox')).toHaveCount(1);

  // The product saved from the list stays among the user's own.
  await page.goto('/shopping-lists/products');
  await expect(page.getByRole('list', { name: 'My products' })).toContainText('Tofu');
});

test('a USER checks items off, and the author sees it without reloading', async ({
  request,
  createUser,
  pageFor,
}) => {
  const [alice, bob] = await Promise.all([createUser('alice'), createUser('bob')]);
  const api = await apiAs(request, alice);
  const list = await api.createList({ title: 'Groceries' });
  await api.addItem(list, { name: 'Milk' });
  await api.addItem(list, { name: 'Bread' });
  await api.assignList(list, bob, 'USER');
  const alicePage = await pageFor(alice);
  await alicePage.goto(`/shopping-lists/${list.uuid}`);
  await expect(items(alicePage).getByRole('checkbox', { name: 'Milk' })).not.toBeChecked();
  const bobPage = await pageFor(bob);
  await bobPage.goto(`/shopping-lists/${list.uuid}`);

  // The check shows a moment after the click, once React Query has the change: check() would
  // look at once.
  await items(bobPage).getByRole('checkbox', { name: 'Milk' }).click();
  await expect(items(bobPage).getByRole('checkbox', { name: 'Milk' })).toBeChecked();

  await expect(items(bobPage).getByText('1 of 2 checked')).toBeVisible();
  await expect(addField(bobPage)).toHaveCount(0);
  await expect(bobPage.getByRole('button', { name: /^More actions/ })).toHaveCount(0);
  // The author's page refetches the items every 15 s.
  const milk = items(alicePage).getByRole('checkbox', { name: 'Milk' });
  await expect(milk).toBeChecked({ timeout: 20_000 });
  await expect(milk).toHaveAccessibleDescription(/^checked by .*\(@e2e_/);
  // Checked items sink to the bottom.
  await expect
    .poll(() =>
      items(alicePage)
        .getByRole('checkbox')
        .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label'))),
    )
    .toEqual(['Bread', 'Milk']);
});
