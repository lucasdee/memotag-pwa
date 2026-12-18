import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { apiAs } from './support/api';
import { setGlobalRole } from './support/db';
import type { RegisteredUser } from './support/users';

// Runs in the system-settings project (playwright.config.ts): the categories are the same for
// everyone, and adding one meanwhile would make the catalog spec's reordering fail.

const test = base.extend<{ tag: string; mod: RegisteredUser }>({
  /** Unique to the test: the categories it creates are named with it first. */
  // eslint-disable-next-line no-empty-pattern
  tag: async ({}, use, testInfo) => {
    await use(`E2E ${Date.now().toString(36)}${testInfo.workerIndex}`);
  },
  /** A global MOD, to add categories. Afterwards the categories named with `tag` are deleted. */
  mod: async ({ createUser, request, tag }, use) => {
    const mod = await createUser('mod');
    await setGlobalRole(mod.username, 'MOD');
    await use(mod);
    const api = await apiAs(request, mod);
    for (const { uuid, name } of await api.categories()) {
      if (name.startsWith(tag)) await api.deleteCatalogItem(`/shopping-categories/${uuid}`);
    }
  },
});

const items = (page: Page) => page.getByRole('region', { name: 'Items' });

/** The names of the items in a category's group, in order. */
const inGroup = (page: Page, category: string) =>
  items(page)
    .getByRole('list', { name: category, exact: true })
    .getByRole('checkbox')
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label')));

/** Drags an item by its handle onto another item's place, with the mouse. */
const dragItem = async (page: Page, name: string, onto: string) => {
  const handle = (item: string) =>
    page.getByRole('button', { name: `Drag ${item} to another category`, exact: true });
  // The mouse only reaches what is in the window, and the items start below the fields above.
  await handle(name).scrollIntoViewIfNeeded();
  const from = await handle(name).boundingBox();
  const to = await handle(onto).boundingBox();
  if (!from || !to) throw new Error('A drag handle is not visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // In steps, as dnd-kit follows the pointer's moves.
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
};

test('items are grouped by category, under its icon, and move between them by dragging or from their menu', async ({
  mod,
  tag,
  request,
  pageFor,
}) => {
  const api = await apiAs(request, mod);
  const dairy = await api.createCategory(`${tag} Dairy`, 'DAIRY');
  const bakery = await api.createCategory(`${tag} Bakery`);
  const list = await api.createList({ title: 'Groceries' });
  await api.addItem(list, { name: 'Butter', categoryUuid: dairy.uuid });
  await api.addItem(list, { name: 'Milk', categoryUuid: bakery.uuid });
  await api.addItem(list, { name: 'Bread', categoryUuid: bakery.uuid });
  await api.addItem(list, { name: 'Batteries' });
  const page = await pageFor(mod, 'mod');
  await page.goto(`/shopping-lists/${list.uuid}`);

  await expect.poll(() => inGroup(page, dairy.name)).toEqual(['Butter']);
  await expect.poll(() => inGroup(page, bakery.name)).toEqual(['Milk', 'Bread']);
  await expect.poll(() => inGroup(page, 'No category')).toEqual(['Batteries']);
  // A category's icon shows before its name. It is decorative, so it has no role.
  const icon = (category: string) =>
    items(page).getByRole('heading', { name: category, exact: true }).locator('[data-icon]');
  await expect(icon(dairy.name)).toHaveAttribute('data-icon', 'DAIRY');
  await expect(icon(bakery.name)).toHaveCount(0);

  await dragItem(page, 'Milk', 'Butter');
  await expect.poll(() => inGroup(page, dairy.name)).toEqual(['Butter', 'Milk']);
  await expect.poll(() => inGroup(page, bakery.name)).toEqual(['Bread']);

  await page.getByRole('button', { name: 'More actions for Batteries' }).click();
  await page.getByRole('menuitem', { name: 'Move to a category' }).click();
  await page.getByRole('menuitem', { name: bakery.name }).click();
  await expect.poll(() => inGroup(page, bakery.name)).toEqual(['Bread', 'Batteries']);
  await expect(items(page).getByRole('list', { name: 'No category' })).toHaveCount(0);

  // Saved: still so after a reload.
  await page.reload();
  await expect.poll(() => inGroup(page, dairy.name)).toEqual(['Butter', 'Milk']);
  await expect.poll(() => inGroup(page, bakery.name)).toEqual(['Bread', 'Batteries']);
});
