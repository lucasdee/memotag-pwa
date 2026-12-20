import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';

const currencyField = (page: Page) => page.getByRole('combobox', { name: 'Currency' });

/** Picks a currency in the open page's currency field, by its code. */
const pickCurrency = async (page: Page, code: string, label: string) => {
  await currencyField(page).fill(code);
  await page.getByRole('option', { name: label }).click();
};

test('the Profile tab changes the display name and the currency of new lists', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const page = await pageFor(alice);
  await page.goto('/settings/profile');
  const profile = page.getByRole('tabpanel', { name: 'Profile' });
  // A new account starts in US dollars.
  await expect(currencyField(page)).toHaveValue('USD – US Dollar');

  await profile.getByLabel('Display name (optional)').fill('Alice Smith');
  await profile.getByRole('button', { name: 'Save' }).click();
  await expect(profile.getByText('Saved.')).toBeVisible();
  await expect(profile.getByRole('heading', { name: 'Alice Smith' })).toBeVisible();

  await pickCurrency(page, 'EUR', 'EUR – Euro');
  await expect(currencyField(page)).toBeEnabled();
  await page.reload();
  await expect(currencyField(page)).toHaveValue('EUR – Euro');

  // A list made now is in euros; one the user already had would keep its currency.
  const list = await (await apiAs(request, alice)).createList({ title: 'Holiday' });
  expect(list.currency).toBe('EUR');
});

test('a list’s currency changes in its List options until an item has a price', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const api = await apiAs(request, alice);
  const list = await api.createList({ title: 'Groceries' });
  await api.addItem(list, { name: 'Milk' });
  const page = await pageFor(alice);
  await page.goto(`/shopping-lists/${list.uuid}`);
  const items = page.getByRole('region', { name: 'Items' });
  const openOptions = () => items.getByRole('button', { name: 'List options' }).click();
  await openOptions();
  await expect(currencyField(page)).toHaveValue('USD – US Dollar');

  await pickCurrency(page, 'PLN', 'PLN – Polish Zloty');
  await expect(currencyField(page)).toBeEnabled();
  await page.reload();
  await openOptions();
  await expect(currencyField(page)).toHaveValue('PLN – Polish Zloty');

  await api.addItem(list, { name: 'Bread', unitPriceMinor: 450 });
  await page.reload();
  await expect(items.getByText('PLN 4.50', { exact: true })).toBeVisible();
  await openOptions();
  await expect(currencyField(page)).toBeDisabled();
  await expect(currencyField(page)).toHaveAccessibleDescription(
    'It can’t be changed once items have prices.',
  );
});
