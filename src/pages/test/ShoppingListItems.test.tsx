import { beforeEach, describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import {
  api,
  authoredBy,
  errorResponse,
  mockApi,
  otherUsers,
  seedCategory,
  seedItem,
  seedList,
  seedProduct,
  type MockList,
} from '../../test/handlers';
import { renderWithProviders, waitForNoDialog } from '../../test/renderWithProviders';
import { itemsKey } from '../../hooks/useShoppingLists';
import { GROUP_BY_CATEGORY_KEY } from '../../hooks/useStoredFlag';
import type { ShoppingListItemCreateRequest } from '../../api/types';

beforeEach(() => {
  mockApi.session = true;
});

const bob = otherUsers[0];

/** Opens the list's page and waits for its items. */
const openList = async (entry: MockList) => {
  const result = renderWithProviders(<AppRoutes />, {
    route: `/shopping-lists/${entry.list.uuid}`,
  });
  const section = await screen.findByRole('region', { name: 'Items' });
  await waitFor(() =>
    expect(within(section).queryByRole('progressbar', { name: 'Loading the items' })).toBeNull(),
  );
  return { ...result, section };
};

/** The items' groups, each as its name and its items' names, in order. */
const groups = (section: HTMLElement) =>
  within(section)
    .getAllByRole('list')
    .map((list) => [
      list.getAttribute('aria-label') ??
        document.getElementById(list.getAttribute('aria-labelledby') ?? '')?.textContent,
      within(list)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('aria-label')),
    ]);

/** Seeds Dairy and Bakery, in that order, and a list with items in both and without one. */
const seedGroceries = (overrides: Parameters<typeof seedList>[0] = {}) => {
  const dairy = seedCategory('Dairy');
  const bakery = seedCategory('Bakery');
  const entry = seedList({ title: 'Groceries', ...overrides });
  seedItem(entry, { name: 'Bread', categoryUuid: bakery.uuid, priceMinor: 450 });
  seedItem(entry, {
    name: 'Milk',
    categoryUuid: dairy.uuid,
    quantity: '2 l',
    priceMinor: 799,
    checked: true,
  });
  seedItem(entry, { name: 'Butter', categoryUuid: dairy.uuid });
  seedItem(entry, { name: 'Batteries' });
  return { entry, dairy, bakery };
};

const menuFor = async (user: Awaited<ReturnType<typeof openList>>['user'], name: string) => {
  await user.click(screen.getByRole('button', { name: `More actions for ${name}` }));
  return screen.getByRole('menu');
};

describe('the items of a list', () => {
  it('groups them by category in the categories’ order, checked ones last, with the total', async () => {
    const { entry } = seedGroceries();
    const { section } = await openList(entry);

    expect(groups(section)).toEqual([
      ['Dairy', ['Butter', 'Milk']],
      ['Bakery', ['Bread']],
      ['No category', ['Batteries']],
    ]);
    expect(within(section).getByText(/^1 of 4 checked · Total: PLN\s12\.49$/)).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toHaveAccessibleDescription('2 l');
  });

  it('lists them in one list when grouping is switched off, which the device remembers', async () => {
    const { entry } = seedGroceries();
    const { user, section } = await openList(entry);

    await user.click(within(section).getByRole('switch', { name: 'Group by category' }));

    expect(groups(section)).toEqual([['Items', ['Bread', 'Butter', 'Batteries', 'Milk']]]);
    expect(localStorage.getItem(GROUP_BY_CATEGORY_KEY)).toBe('off');
  });

  it('lets a USER check items, says who else checked one, and offers nothing else', async () => {
    const entry = seedList({ role: 'USER', ...authoredBy(bob) });
    seedItem(entry, { name: 'Milk' });
    seedItem(entry, {
      name: 'Eggs',
      checked: true,
      checkedByUuid: bob.uuid,
      checkedByUsername: bob.username,
      checkedByDisplayName: bob.displayName,
    });
    const { user, section } = await openList(entry);

    await user.click(within(section).getByRole('checkbox', { name: 'Milk' }));

    expect(within(section).getByRole('checkbox', { name: 'Milk' })).toBeChecked();
    await waitFor(() => expect(entry.items[0]).toMatchObject({ checked: true }));
    expect(entry.items[0].checkedByUuid).toBe(mockApi.user.uuid);
    expect(within(section).getByRole('checkbox', { name: 'Eggs' })).toHaveAccessibleDescription(
      'checked by Bob Builder (@bob)',
    );
    expect(
      within(section).getByRole('checkbox', { name: 'Milk' }),
    ).not.toHaveAccessibleDescription();
    expect(within(section).queryByRole('combobox', { name: 'Add an item' })).toBeNull();
    expect(within(section).queryByRole('button', { name: /^More actions/ })).toBeNull();
    expect(within(section).queryByRole('button', { name: /^Drag/ })).toBeNull();
  });

  it('shows a check at once and keeps it while it is saved, even through a refetch', async () => {
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.put(api('/shopping-lists/:listUuid/items/:itemUuid/checked'), async () => {
        await held;
        return undefined;
      }),
    );
    const { user, section, queryClient } = await openList(entry);
    const milk = within(section).getByRole('checkbox', { name: 'Milk' });

    await user.click(milk);
    expect(milk).toBeChecked();
    await act(() => queryClient.refetchQueries({ queryKey: itemsKey(entry.list.uuid) }));
    expect(milk).toBeChecked();

    release();
    await waitFor(() => expect(entry.items[0].checked).toBe(true));
    expect(within(section).getByRole('checkbox', { name: 'Milk' })).toBeChecked();
  });

  it('shows the item as it was, and why, when a check can’t be saved', async () => {
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    server.use(
      http.put(api('/shopping-lists/:listUuid/items/:itemUuid/checked'), () =>
        HttpResponse.json({ message: 'Down' }, { status: 503 }),
      ),
    );
    const { user, section } = await openList(entry);

    await user.click(within(section).getByRole('checkbox', { name: 'Milk' }));

    expect(await within(section).findByRole('alert')).toHaveTextContent(
      'Could not change “Milk”. Something went wrong on the server.',
    );
    expect(within(section).getByRole('checkbox', { name: 'Milk' })).not.toBeChecked();
  });

  it('says so when the list has no items yet', async () => {
    const { section } = await openList(seedList());

    expect(within(section).getByText('No items yet.')).toBeVisible();
    expect(within(section).queryByText(/checked/)).toBeNull();
  });

  it('offers Retry when the items can’t be loaded', async () => {
    let fail = true;
    server.use(
      http.get(api('/shopping-lists/:listUuid/items'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    const { user, section } = await openList(entry);

    expect(within(section).getByRole('alert')).toHaveTextContent(
      'Could not load the items. Something went wrong on the server.',
    );
    fail = false;
    await user.click(within(section).getByRole('button', { name: 'Retry' }));

    expect(await within(section).findByRole('checkbox', { name: 'Milk' })).toBeInTheDocument();
  });
});

describe('adding items', () => {
  /** Records the bodies posted for new items; the default handler still answers. */
  const captureAdds = () => {
    const bodies: ShoppingListItemCreateRequest[] = [];
    server.use(
      http.post(api('/shopping-lists/:listUuid/items'), async ({ request }) => {
        bodies.push((await request.clone().json()) as ShoppingListItemCreateRequest);
        return undefined;
      }),
    );
    return bodies;
  };

  const field = () => screen.getByRole('combobox', { name: 'Add an item' });

  it('adds a product picked with its category, marking those already on the list', async () => {
    const bodies = captureAdds();
    const dairy = seedCategory('Dairy');
    const milk = seedProduct('Milk', { categoryUuid: dairy.uuid });
    seedProduct('Oat milk', { source: 'CUSTOM' });
    const entry = seedList();
    seedItem(entry, { name: 'oat milk' });
    const { user, section } = await openList(entry);

    await user.type(field(), 'milk');

    const oat = await screen.findByRole('option', { name: /^Oat milk/ });
    expect(within(oat).getByText('Mine')).toBeVisible();
    expect(within(oat).getByText('On the list')).toBeVisible();
    const picked = screen.getByRole('option', { name: /^Milk/ });
    expect(within(picked).getByText('Dairy')).toBeVisible();
    expect(within(picked).queryByText('On the list')).toBeNull();
    // An exact match is offered as the product, not as a new name.
    expect(screen.queryByRole('option', { name: /^Add “/ })).toBeNull();
    await user.click(picked);

    await waitFor(() => expect(groups(section)[0]).toEqual(['Dairy', ['Milk']]));
    expect(bodies).toEqual([{ name: 'Milk', categoryUuid: dairy.uuid, productUuid: milk.uuid }]);
    expect(field()).toHaveValue('');
  });

  it('adds the name typed on Enter, and checks it first', async () => {
    const bodies = captureAdds();
    const entry = seedList();
    const { user, section } = await openList(entry);

    await user.type(field(), '   {Enter}');
    expect(
      within(section).getByText('Please provide a name that is at least 1 character long'),
    ).toBeVisible();
    expect(bodies).toEqual([]);

    await user.type(field(), 'Eggs{Enter}');

    expect(await within(section).findByRole('checkbox', { name: 'Eggs' })).toBeInTheDocument();
    expect(bodies).toEqual([{ name: 'Eggs' }]);
  });

  it('adds the product of a name entered before the suggestions caught up', async () => {
    const bodies = captureAdds();
    const dairy = seedCategory('Dairy');
    const milk = seedProduct('Milk', { categoryUuid: dairy.uuid });
    const { user, section } = await openList(seedList());

    // Typed and entered at once, well before the search starts.
    await user.type(field(), 'milk{Enter}');

    await waitFor(() => expect(groups(section)).toEqual([['Dairy', ['Milk']]]));
    expect(bodies).toEqual([{ name: 'Milk', categoryUuid: dairy.uuid, productUuid: milk.uuid }]);
  });

  it('adds the next item while the counts of the last one are still being refetched', async () => {
    const entry = seedList();
    const { user, section } = await openList(entry);
    // From now on, refetching the list (for its counts) takes until the end of the test.
    server.use(http.get(api('/shopping-lists/:listUuid'), () => new Promise<undefined>(() => {})));

    await user.type(field(), 'Eggs{Enter}');
    await within(section).findByRole('checkbox', { name: 'Eggs' });
    await user.clear(field());
    await user.type(field(), 'Milk{Enter}');

    expect(await within(section).findByRole('checkbox', { name: 'Milk' })).toBeInTheDocument();
    expect(entry.items.map(({ name }) => name)).toEqual(['Eggs', 'Milk']);
  });

  it('saves a name to My products first when asked', async () => {
    const bodies = captureAdds();
    const entry = seedList();
    const { user, section } = await openList(entry);

    await user.type(field(), 'Tofu');
    await user.click(
      await screen.findByRole('option', { name: 'Add “Tofu” and save it to My products' }),
    );

    expect(await within(section).findByRole('checkbox', { name: 'Tofu' })).toBeInTheDocument();
    const tofu = mockApi.products.find(({ name }) => name === 'Tofu');
    expect(tofu).toMatchObject({ source: 'CUSTOM', ownerUuid: mockApi.user.uuid });
    expect(bodies).toEqual([{ name: 'Tofu', productUuid: tofu?.uuid }]);
  });

  it('says why an item can’t be added, keeping what was typed', async () => {
    server.use(
      http.post(api('/shopping-lists/:listUuid/items'), () =>
        errorResponse(409, 'SHOPPING_LIST_FULL', 'A shopping list can have at most 200 items'),
      ),
    );
    const { user, section } = await openList(seedList());

    await user.type(field(), 'Eggs{Enter}');

    expect(
      await within(section).findByText('A shopping list can have at most 200 items'),
    ).toBeVisible();
    expect(field()).toHaveValue('Eggs');
  });
});

describe('changing items', () => {
  it('edits an item’s details in a dialog, checking the price as typed', async () => {
    const dairy = seedCategory('Dairy');
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    const { user, section } = await openList(entry);

    await user.click(within(await menuFor(user, 'Milk')).getByRole('menuitem', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit “Milk”' });
    await user.type(within(dialog).getByLabelText('Quantity'), '2 l');
    await user.type(within(dialog).getByLabelText('Price'), '3.495');
    await user.type(within(dialog).getByLabelText('Note'), 'Organic');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Dairy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(within(dialog).getByText('Please provide a price such as 12.50')).toBeVisible();
    await user.clear(within(dialog).getByLabelText('Price'));
    await user.type(within(dialog).getByLabelText('Price'), '3,49');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(entry.items[0]).toMatchObject({
      quantity: '2 l',
      description: 'Organic',
      priceMinor: 349,
      categoryUuid: dairy.uuid,
    });
    expect(groups(section)).toEqual([['Dairy', ['Milk']]]);
    expect(within(section).getByRole('checkbox', { name: 'Milk' })).toHaveAccessibleDescription(
      '2 l · Organic',
    );
    expect(within(section).getByText(/^PLN\s3\.49$/)).toBeVisible();
  });

  it('moves an item to another category from its menu', async () => {
    const { entry, bakery } = seedGroceries();
    const { user, section } = await openList(entry);

    await user.click(
      within(await menuFor(user, 'Butter')).getByRole('menuitem', { name: 'Move to a category' }),
    );
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Dairy' })).toHaveClass('Mui-selected');
    await user.click(within(menu).getByRole('menuitem', { name: 'Bakery' }));

    // At once, before the API has it.
    expect(groups(section)).toEqual([
      ['Dairy', ['Milk']],
      ['Bakery', ['Bread', 'Butter']],
      ['No category', ['Batteries']],
    ]);
    await waitFor(() => expect(entry.items[2].categoryUuid).toBe(bakery.uuid));
  });

  it('deletes an item from its menu', async () => {
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    seedItem(entry, { name: 'Eggs' });
    const { user, section } = await openList(entry);

    await user.click(within(await menuFor(user, 'Milk')).getByRole('menuitem', { name: 'Delete' }));

    await waitFor(() => expect(groups(section)).toEqual([['No category', ['Eggs']]]));
    expect(entry.items.map(({ name }) => name)).toEqual(['Eggs']);
  });
});
