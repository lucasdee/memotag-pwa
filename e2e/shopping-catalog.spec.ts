import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { apiAs } from './support/api';
import { setGlobalRole } from './support/db';
import type { RegisteredUser } from './support/users';

// Runs in the system-settings project (playwright.config.ts): the categories, their order, the
// SYSTEM products are the same for everyone.

const test = base.extend<{ tag: string; mod: RegisteredUser }>({
  /**
   * Unique to the test. The categories and products it creates are named with it first, so the
   * test finds its own among any others, and the cleanup deletes them.
   */
  // eslint-disable-next-line no-empty-pattern
  tag: async ({}, use, testInfo) => {
    await use(`E2E ${Date.now().toString(36)}${testInfo.workerIndex}`);
  },
  /**
   * A user with the global role MOD. Afterwards, even when the test failed, the categories and
   * SYSTEM products named with `tag` are deleted.
   */
  mod: async ({ createUser, request, tag }, use) => {
    const mod = await createUser('mod');
    await setGlobalRole(mod.username, 'MOD');
    await use(mod);
    const api = await apiAs(request, mod);
    for (const { uuid } of await api.systemProducts(tag)) {
      await api.deleteCatalogItem(`/products/${uuid}`);
    }
    for (const { uuid, name } of await api.categories()) {
      if (name.startsWith(tag)) await api.deleteCatalogItem(`/shopping-categories/${uuid}`);
    }
  },
});

/** The names of the test's own categories, in the order the Categories tab shows them. */
const ownCategories = async (page: Page, tag: string) =>
  (
    await page.getByRole('list', { name: 'Categories' }).getByRole('listitem').allTextContents()
  ).filter((name) => name.startsWith(tag));

/** The icon the Categories tab shows with a category. It is decorative, so it has no role. */
const categoryIcon = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Categories' })
    .getByRole('listitem')
    .filter({ hasText: name })
    .locator('[data-icon]');

/** Drags a category by its handle onto another's place, with the mouse. */
const dragCategory = async (page: Page, name: string, onto: string) => {
  const from = await page.getByRole('button', { name: `Drag ${name}`, exact: true }).boundingBox();
  const to = await page.getByRole('button', { name: `Drag ${onto}`, exact: true }).boundingBox();
  if (!from || !to) throw new Error('A drag handle is not visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // In steps, as dnd-kit follows the pointer's moves.
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
};

test.describe('shopping catalog', () => {
  test('a MOD orders the categories by dragging, with the keyboard and with the buttons, gives them icons, edits and deletes them', async ({
    mod,
    tag,
    createUser,
    pageFor,
  }) => {
    const [produce, bakery, dairy] = ['Produce', 'Bakery', 'Dairy'].map((name) => `${tag} ${name}`);
    const page = await pageFor(mod, 'mod');
    await page.goto('/settings/categories');

    for (const name of [produce, bakery, dairy]) {
      await page.getByRole('textbox', { name: 'New category' }).fill(name);
      if (name === dairy) {
        await page.getByRole('combobox', { name: 'Icon' }).click();
        await page.getByRole('option', { name: 'Dairy', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(page.getByRole('textbox', { name: 'New category' })).toHaveValue('');
    }
    await expect.poll(() => ownCategories(page, tag)).toEqual([produce, bakery, dairy]);
    await expect(categoryIcon(page, dairy)).toHaveAttribute('data-icon', 'DAIRY');
    await expect(categoryIcon(page, produce)).toHaveCount(0);

    await dragCategory(page, dairy, produce);
    await expect.poll(() => ownCategories(page, tag)).toEqual([dairy, produce, bakery]);

    // The new order shows at once, but the categories don't move again until it is saved,
    // which enables the buttons again.
    await expect(
      page.getByRole('button', { name: `Move ${dairy} down`, exact: true }),
    ).toBeEnabled();
    // The keyboard: Space picks the category up, the arrow keys move it, Space drops it. Each
    // step is announced to screen readers, and the next key waits for that, as a person would.
    // Right after the pick-up, dnd-kit announces the category over its own place, once it has
    // measured where the categories are: an arrow key before that moves nothing.
    const all = await page
      .getByRole('list', { name: 'Categories' })
      .getByRole('listitem')
      .allTextContents();
    const from = all.indexOf(bakery) + 1;
    const announced = (text: string) =>
      expect(page.getByText(text, { exact: true })).toBeAttached();
    await page.getByRole('button', { name: `Drag ${bakery}`, exact: true }).focus();
    await page.keyboard.press('Space');
    await announced(`${bakery} is over position ${from} of ${all.length}.`);
    // dnd-kit only listens for the arrow keys from a timer it sets at the pick-up, which can
    // still be waiting when the announcement shows, as Chrome handles input before timers: an
    // arrow key then moved nothing in 3 of 5 runs. A timer set now runs after it.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
    await page.keyboard.press('ArrowUp');
    await announced(`${bakery} is over position ${from - 1} of ${all.length}.`);
    await page.keyboard.press('Space');
    await announced(`${bakery} was dropped at position ${from - 1} of ${all.length}.`);
    await expect.poll(() => ownCategories(page, tag)).toEqual([dairy, bakery, produce]);

    await page.getByRole('button', { name: `Move ${dairy} down`, exact: true }).click();
    await expect.poll(() => ownCategories(page, tag)).toEqual([bakery, dairy, produce]);

    await page.reload();
    await expect.poll(() => ownCategories(page, tag)).toEqual([bakery, dairy, produce]);

    const bread = `${tag} Bread`;
    await page.getByRole('button', { name: `Edit ${bakery}`, exact: true }).click();
    const edit = page.getByRole('dialog', { name: `Edit “${bakery}”` });
    await edit.getByRole('textbox', { name: 'Name' }).fill(bread);
    await edit.getByRole('combobox', { name: 'Icon' }).click();
    await page.getByRole('option', { name: 'Bread', exact: true }).click();
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => ownCategories(page, tag)).toEqual([bread, dairy, produce]);
    await expect(categoryIcon(page, bread)).toHaveAttribute('data-icon', 'BREAD');

    await page.getByRole('button', { name: `Delete ${produce}`, exact: true }).click();
    await page
      .getByRole('dialog', { name: `Delete “${produce}”?` })
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect.poll(() => ownCategories(page, tag)).toEqual([bread, dairy]);

    const user = await createUser('user');
    const userPage = await pageFor(user, 'user');
    await userPage.goto('/settings/categories');
    await expect.poll(() => ownCategories(userPage, tag)).toEqual([bread, dairy]);
    await expect(categoryIcon(userPage, bread)).toHaveAttribute('data-icon', 'BREAD');
    await expect(categoryIcon(userPage, dairy)).toHaveAttribute('data-icon', 'DAIRY');
    await expect(userPage.getByRole('button', { name: `Drag ${bread}`, exact: true })).toHaveCount(
      0,
    );
    await expect(userPage.getByText('Only MODs and administrators can change them.')).toBeVisible();
  });

  test('a MOD adds, changes and deletes a SYSTEM product, which a user sees', async ({
    mod,
    tag,
    createUser,
    pageFor,
    request,
  }) => {
    const dairy = `${tag} Dairy`;
    await (await apiAs(request, mod)).createCategory(dairy);
    const page = await pageFor(mod, 'mod');
    await page.goto('/settings/products');

    await page.getByRole('button', { name: 'Add product' }).click();
    const add = page.getByRole('dialog', { name: 'Add a product' });
    await add.getByRole('textbox', { name: 'Name' }).fill(`${tag} Milk`);
    await add.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: dairy }).click();
    await add.getByRole('button', { name: 'Save' }).click();
    await expect(add).toBeHidden();

    await page.getByRole('searchbox', { name: 'Find a product' }).fill(tag);
    const products = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    await expect(products).toHaveText([`${tag} Milk${dairy}`]);

    await page.getByRole('button', { name: `Edit ${tag} Milk`, exact: true }).click();
    const edit = page.getByRole('dialog', { name: `Edit “${tag} Milk”` });
    await edit.getByRole('textbox', { name: 'Name' }).fill(`${tag} Whole milk`);
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(products).toHaveText([`${tag} Whole milk${dairy}`]);

    const user = await createUser('user');
    const userPage = await pageFor(user, 'user');
    await userPage.goto('/settings/products');
    await userPage.getByRole('searchbox', { name: 'Find a product' }).fill(tag);
    await expect(userPage.getByRole('list', { name: 'Products' }).getByRole('listitem')).toHaveText(
      [`${tag} Whole milk${dairy}`],
    );
    await expect(userPage.getByRole('button', { name: /^Edit / })).toHaveCount(0);

    await page.getByRole('button', { name: `Delete ${tag} Whole milk`, exact: true }).click();
    await page
      .getByRole('dialog', { name: `Delete “${tag} Whole milk”?` })
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(page.getByText('No products found')).toBeVisible();
  });
});
