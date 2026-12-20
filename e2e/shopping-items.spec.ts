import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { apiAs } from './support/api';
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
  const alice = await createUser('alice');
  const list = await (await apiAs(request, alice)).createList({ title: 'Groceries' });
  // The list's own currency: its author's default.
  const { currency } = list;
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
  await dialog.getByLabel('Price per unit').fill('1,25');
  await expect(dialog.getByText(`Total: ${price(12.5, currency)}`)).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectNoDialog(page);

  await expect(items(page).getByRole('checkbox', { name: 'Eggs' })).toHaveAccessibleDescription(
    `10 pcs · ${price(1.25, currency)}/pc`,
  );
  await expect(
    items(page).getByText(
      `0 of 2 checked · Total: ${price(12.5, currency)} · 1 item without a price`,
    ),
  ).toBeVisible();
  // Once shopping has started, the total is split into what is in the cart and what is left.
  await items(page).getByRole('checkbox', { name: 'Eggs' }).click();
  await expect(
    items(page).getByText(
      `1 of 2 checked · Total: ${price(12.5, currency)} (in cart ${price(12.5, currency)}, left ${price(0, currency)})`,
    ),
  ).toBeVisible();

  await fromMenu(page, 'Tofu', 'Delete');
  await expect(items(page).getByRole('checkbox', { name: 'Tofu' })).toHaveCount(0);
  await page.reload();
  await expect(items(page).getByRole('checkbox')).toHaveCount(1);

  // The product saved from the list stays among the user's own.
  await page.goto('/shopping-lists/products');
  await expect(page.getByRole('list', { name: 'My products' })).toContainText('Tofu');
});

test('a product brings its unit, and an item costs its quantity times its unit price', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const api = await apiAs(request, alice);
  // The user's own product, so the test changes nothing others see.
  await api.createProduct({ name: 'Smoked ham', unit: 'KG', source: 'CUSTOM' });
  const list = await api.createList({ title: 'Deli' });
  const { currency } = list;
  const page = await pageFor(alice);
  await page.goto(`/shopping-lists/${list.uuid}`);

  await addField(page).fill('Smoked');
  await page.getByRole('option', { name: /^Smoked ham/ }).click();
  const ham = items(page).getByRole('checkbox', { name: 'Smoked ham' });
  await expect(ham).toHaveAccessibleDescription('1 kg');

  await fromMenu(page, 'Smoked ham', 'Edit');
  const dialog = page.getByRole('dialog', { name: 'Edit “Smoked ham”' });
  await expect(dialog.getByRole('combobox', { name: 'Unit' })).toHaveText('kg');
  await dialog.getByLabel('Quantity').fill('0,5');
  await dialog.getByLabel('Price per unit').fill('12,50');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectNoDialog(page);

  await expect(ham).toHaveAccessibleDescription(`0.5 kg · ${price(12.5, currency)}/kg`);
  await expect(items(page).getByText(price(6.25, currency), { exact: true })).toBeVisible();
  await expect(items(page).getByText(`Total: ${price(6.25, currency)}`)).toBeVisible();
  // The list's card adds up the same total.
  await page.goto('/shopping-lists');
  await expect(
    page.getByRole('article', { name: 'Deli' }).getByText(`Total: ${price(6.25, currency)}`),
  ).toBeVisible();
});

test('a product’s variants are asked for when it is added, the default first', async ({
  request,
  createUser,
  pageFor,
}) => {
  const alice = await createUser('alice');
  const list = await (await apiAs(request, alice)).createList({ title: 'Household' });
  const page = await pageFor(alice);

  await test.step('variants and a default are set on a product of the user’s own', async () => {
    await page.goto('/shopping-lists/products');
    await page.getByRole('button', { name: 'Add product' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a product' });
    await dialog.getByLabel('Name').fill('Bin bags');
    const variants = dialog.getByRole('combobox', { name: 'Variants' });
    for (const variant of ['35 l', '60 l', '80 l']) {
      await variants.fill(variant);
      await variants.press('Enter');
    }
    await dialog.getByRole('combobox', { name: 'Default variant' }).click();
    await page.getByRole('option', { name: '60 l' }).click();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expectNoDialog(page);
  });

  await test.step('adding it asks which variant, with the default ready for Enter', async () => {
    await page.goto(`/shopping-lists/${list.uuid}`);
    await addField(page).fill('Bin');
    await page.getByRole('option', { name: /^Bin bags/ }).click();
    const question = page.getByRole('group', { name: 'Which variant of “Bin bags”?' });
    await expect(question.getByRole('button', { name: '60 l' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(items(page).getByRole('checkbox', { name: 'Bin bags · 60 l' })).toBeAttached();
    await expect(question).toHaveCount(0);
    await expect(addField(page)).toBeFocused();

    await addField(page).fill('bin bags');
    await page.keyboard.press('Enter');
    await expect(question.getByRole('button', { name: '60 l · on the list' })).toBeVisible();
    await question.getByRole('button', { name: '80 l' }).click();
    await expect(items(page).getByRole('checkbox', { name: 'Bin bags · 80 l' })).toBeAttached();
  });

  await test.step('an item’s variant is changed in its dialog', async () => {
    await fromMenu(page, 'Bin bags · 80 l', 'Edit');
    const dialog = page.getByRole('dialog', { name: 'Edit “Bin bags · 80 l”' });
    await dialog.getByRole('combobox', { name: 'Variant' }).fill('120 l');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expectNoDialog(page);

    await page.reload();
    await expect
      .poll(() =>
        items(page)
          .getByRole('checkbox')
          .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label'))),
      )
      .toEqual(['Bin bags · 60 l', 'Bin bags · 120 l']);
  });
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
  // Fast-forwarded below to the next refetch, instead of waiting for it.
  await alicePage.clock.install();
  await alicePage.goto(`/shopping-lists/${list.uuid}`);
  await expect(items(alicePage).getByRole('checkbox', { name: 'Milk' })).not.toBeChecked();
  const bobPage = await pageFor(bob);
  await bobPage.goto(`/shopping-lists/${list.uuid}`);

  // The check shows a moment after the click, once React Query has the change: check() would
  // look at once. It shows before the API has it, so the save is awaited too.
  const saved = bobPage.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.url().endsWith('/checked'),
  );
  await items(bobPage).getByRole('checkbox', { name: 'Milk' }).click();
  await expect(items(bobPage).getByRole('checkbox', { name: 'Milk' })).toBeChecked();
  expect((await saved).ok()).toBe(true);

  await expect(items(bobPage).getByText('1 of 2 checked')).toBeVisible();
  await expect(addField(bobPage)).toHaveCount(0);
  await expect(bobPage.getByRole('button', { name: /^More actions/ })).toHaveCount(0);
  // The author's page refetches the items every 15 s (LIST_POLL_MS).
  await alicePage.clock.fastForward('00:15');
  const milk = items(alicePage).getByRole('checkbox', { name: 'Milk' });
  await expect(milk).toBeChecked();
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
