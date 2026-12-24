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
import { captureDownloads } from '../../test/downloads';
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

/**
 * Seeds Dairy, with an icon, and Bakery, without one, in that order, and a list with items in
 * both and without one.
 */
const seedGroceries = (overrides: Parameters<typeof seedList>[0] = {}) => {
  const dairy = seedCategory('Dairy', 'DAIRY');
  const bakery = seedCategory('Bakery');
  const entry = seedList({ title: 'Groceries', ...overrides });
  seedItem(entry, { name: 'Bread', categoryUuid: bakery.uuid, unitPriceMinor: 450 });
  seedItem(entry, {
    name: 'Milk',
    categoryUuid: dairy.uuid,
    quantity: 2,
    unit: 'L',
    unitPriceMinor: 399,
    checked: true,
  });
  seedItem(entry, { name: 'Butter', categoryUuid: dairy.uuid });
  seedItem(entry, { name: 'Batteries' });
  return { entry, dairy, bakery };
};

/** The icon shown in `element`, which is decorative and so has no role; null for none. */
const iconIn = (element: HTMLElement) =>
  element.querySelector('[data-icon]')?.getAttribute('data-icon') ?? null;

/** Opens the List options dialog from the button beside the items' heading. */
const openOptions = async (
  user: Awaited<ReturnType<typeof openList>>['user'],
  section: HTMLElement,
) => {
  await user.click(within(section).getByRole('button', { name: 'List options' }));
  return screen.getByRole('dialog', { name: 'List options' });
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
    expect(iconIn(within(section).getByRole('heading', { name: 'Dairy' }))).toBe('DAIRY');
    expect(iconIn(within(section).getByRole('heading', { name: 'Bakery' }))).toBeNull();
    // Milk costs 2 × 3.99 and is in the cart; Bread is left; Butter and Batteries have no price.
    expect(
      within(section).getByText(
        /^1 of 4 checked · Total: PLN\s12\.48 \(in cart PLN\s7\.98, left PLN\s4\.50\) · 2 items without a price$/,
      ),
    ).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toHaveAccessibleDescription(
      /^2 l · PLN\s3\.99\/l$/,
    );
    expect(within(section).getByText(/^PLN\s7\.98$/)).toBeVisible();
    // One piece is left unsaid, and so is the price of one unit, which is what it costs.
    expect(screen.getByRole('checkbox', { name: 'Bread' })).not.toHaveAccessibleDescription();
  });

  it('totals the list without a split until something is checked, and not at all unpriced', async () => {
    const entry = seedList();
    seedItem(entry, { name: 'Ham', quantity: 0.33, unit: 'KG', unitPriceMinor: 1999 });
    seedItem(entry, { name: 'Nails', quantity: 0.5, unitPriceMinor: 1 });
    const unpriced = seedList();
    seedItem(unpriced, { name: 'Milk' });

    const { section, unmount } = await openList(entry);
    // 659.67 rounds to 660 and half a grosz to 1, as the API rounds them.
    expect(within(section).getByText(/^0 of 2 checked · Total: PLN\s6\.61$/)).toBeVisible();
    expect(within(section).getByRole('checkbox', { name: 'Ham' })).toHaveAccessibleDescription(
      /^0\.33 kg · PLN\s19\.99\/kg$/,
    );
    unmount();

    const other = await openList(unpriced);
    expect(within(other.section).getByText('0 of 1 checked')).toBeVisible();
  });

  it('lists them in one list when grouping is switched off, which the device remembers', async () => {
    const { entry } = seedGroceries();
    const { user, section } = await openList(entry);

    const options = await openOptions(user, section);
    const grouping = within(options).getByRole('switch', { name: 'Group by category' });
    expect(grouping).toHaveAccessibleDescription('Only on this device.');
    await user.click(grouping);
    await user.click(within(options).getByRole('button', { name: 'Close' }));
    await waitForNoDialog();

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

describe('downloading the list', () => {
  const download = async ({ user, section }: Awaited<ReturnType<typeof openList>>) => {
    await user.click(within(section).getByRole('button', { name: 'Download' }));
    await user.click(screen.getByRole('menuitem', { name: 'Title as a heading' }));
  };

  it('saves the description, and the items as shown, with a check still being saved', async () => {
    const downloads = captureDownloads();
    server.use(
      http.put(
        api('/shopping-lists/:listUuid/items/:itemUuid/checked'),
        () => new Promise(() => {}),
      ),
    );
    const { entry } = seedGroceries({ description: 'For **Saturday**', currency: 'USD' });
    const page = await openList(entry);

    await page.user.click(within(page.section).getByRole('checkbox', { name: 'Bread' }));
    await download(page);

    expect(await downloads()).toEqual([
      {
        name: 'Groceries.md',
        text: [
          '# Groceries\n\nFor **Saturday**',
          '## Dairy\n\n- [ ] Butter\n- [x] Milk (2 l · $3.99/l · $7.98)',
          '## Bakery\n\n- [x] Bread ($4.50)',
          '## No category\n\n- [ ] Batteries\n',
        ].join('\n\n'),
      },
    ]);
  });

  it('saves the items in one list when grouping is switched off', async () => {
    localStorage.setItem(GROUP_BY_CATEGORY_KEY, 'off');
    const downloads = captureDownloads();
    const entry = seedList({ title: 'Groceries' });
    seedItem(entry, { name: 'Milk', categoryUuid: seedCategory('Dairy').uuid });

    await download(await openList(entry));

    expect((await downloads())[0].text).toBe('# Groceries\n\n## Items\n\n- [ ] Milk\n');
  });

  it('can’t be done while the items can’t be loaded', async () => {
    server.use(
      http.get(api('/shopping-lists/:listUuid/items'), () =>
        errorResponse(500, 'INTERNAL_ERROR', 'Something went wrong'),
      ),
    );
    const { section } = await openList(seedList());

    expect(within(section).getByRole('button', { name: 'Download' })).toBeDisabled();
  });
});

describe('the list’s currency', () => {
  const currency = (options: HTMLElement) =>
    within(options).getByRole('combobox', { name: 'Currency' });

  it('lets an editor change it in List options while no item has a price', async () => {
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    const { user, section } = await openList(entry);
    const options = await openOptions(user, section);
    expect(currency(options)).toHaveValue('PLN – Polish Zloty');
    expect(currency(options)).toHaveAccessibleDescription('The currency of this list’s prices.');

    await user.clear(currency(options));
    await user.type(currency(options), 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));

    await waitFor(() => expect(entry.list.currency).toBe('EUR'));
    expect(currency(options)).toHaveValue('EUR – Euro');
    expect(entry.list.version).toBe(1);
  });

  it('shows prices in it, and locks it once an item has a price', async () => {
    const entry = seedList({ currency: 'EUR' });
    seedItem(entry, { name: 'Milk', unitPriceMinor: 399 });
    const { user, section } = await openList(entry);

    expect(within(section).getByText('€3.99')).toBeVisible();
    const options = await openOptions(user, section);
    expect(currency(options)).toBeDisabled();
    expect(currency(options)).toHaveAccessibleDescription(
      'It can’t be changed once items have prices.',
    );
  });

  it('says why a change was refused, keeping the currency it had, until closed', async () => {
    server.use(
      http.put(api('/shopping-lists/:listUuid/currency'), () =>
        errorResponse(
          409,
          'SHOPPING_LIST_CURRENCY_LOCKED',
          "The currency can't change once items have prices",
        ),
      ),
    );
    const { user, section } = await openList(seedList());
    const options = await openOptions(user, section);

    await user.clear(currency(options));
    await user.type(currency(options), 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));

    expect(await within(options).findByRole('alert')).toHaveTextContent(
      "Could not change the currency. The currency can't change once items have prices",
    );
    expect(currency(options)).toHaveValue('PLN – Polish Zloty');
    expect(currency(options)).toBeEnabled();

    await user.click(within(options).getByRole('button', { name: 'Close' }));
    await waitForNoDialog();
    const reopened = await openOptions(user, section);
    expect(within(reopened).queryByRole('alert')).toBeNull();
  });

  it('says on the page why a change was refused once List options is closed', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.put(api('/shopping-lists/:listUuid/currency'), async () => {
        await held;
        return errorResponse(
          409,
          'SHOPPING_LIST_CURRENCY_LOCKED',
          "The currency can't change once items have prices",
        );
      }),
    );
    const { user, section } = await openList(seedList());
    const options = await openOptions(user, section);

    await user.clear(currency(options));
    await user.type(currency(options), 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));
    await user.click(within(options).getByRole('button', { name: 'Close' }));
    await waitForNoDialog();
    release();

    const alert = await within(section).findByRole('alert');
    expect(alert).toHaveTextContent(
      "Could not change the currency. The currency can't change once items have prices",
    );
    await user.click(within(alert).getByRole('button', { name: 'Close' }));
    expect(within(section).queryByRole('alert')).toBeNull();
  });

  it('isn’t offered to a USER of the list, who still has the grouping switch', async () => {
    const { user, section } = await openList(seedList({ role: 'USER', ...authoredBy(bob) }));
    const options = await openOptions(user, section);

    expect(within(options).getByRole('switch', { name: 'Group by category' })).toBeChecked();
    expect(within(options).queryByRole('combobox', { name: 'Currency' })).toBeNull();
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

  it('adds a product picked with its category and unit, marking those already on the list', async () => {
    const bodies = captureAdds();
    const dairy = seedCategory('Dairy', 'DAIRY');
    const milk = seedProduct('Milk', { categoryUuid: dairy.uuid, unit: 'L' });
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
    expect(iconIn(picked)).toBe('DAIRY');
    expect(within(picked).queryByText('On the list')).toBeNull();
    // An exact match is offered as the product, not as a new name.
    expect(screen.queryByRole('option', { name: /^Add “/ })).toBeNull();
    await user.click(picked);

    await waitFor(() => expect(groups(section)[0]).toEqual(['Dairy', ['Milk']]));
    expect(bodies).toEqual([
      { name: 'Milk', categoryUuid: dairy.uuid, unit: 'L', productUuid: milk.uuid },
    ]);
    expect(within(section).getByRole('checkbox', { name: 'Milk' })).toHaveAccessibleDescription(
      '1 l',
    );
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
    expect(bodies).toEqual([
      { name: 'Milk', categoryUuid: dairy.uuid, unit: 'PIECE', productUuid: milk.uuid },
    ]);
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
    expect(bodies).toEqual([{ name: 'Tofu', unit: 'PIECE', productUuid: tofu?.uuid }]);
  });

  it('asks which variant of a product to add, with the default first, focused for Enter', async () => {
    const bodies = captureAdds();
    const bags = seedProduct('Bin bags', {
      unit: 'PACK',
      variants: ['35 l', '60 l', '120 l'],
      defaultVariant: '60 l',
    });
    const entry = seedList();
    seedItem(entry, { name: 'Bin bags', variant: '35 l', productUuid: bags.uuid });
    const { user, section } = await openList(entry);

    await user.type(field(), 'bin');
    await user.click(await screen.findByRole('option', { name: /^Bin bags/ }));

    const question = screen.getByRole('group', { name: 'Which variant of “Bin bags”?' });
    expect(
      within(question)
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual(['60 l', '35 l · on the list', '120 l', 'Any']);
    expect(within(question).getByRole('button', { name: '60 l' })).toHaveFocus();
    expect(bodies).toEqual([]);
    await user.keyboard('{Enter}');

    expect(
      await within(section).findByRole('checkbox', { name: 'Bin bags · 60 l' }),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      { name: 'Bin bags', unit: 'PACK', productUuid: bags.uuid, variant: '60 l' },
    ]);
    expect(screen.queryByRole('group', { name: /^Which variant/ })).toBeNull();
    expect(field()).toHaveValue('');
    expect(field()).toHaveFocus();
  });

  it('adds another variant or none, and Escape or typing on closes the question', async () => {
    const bodies = captureAdds();
    const bags = seedProduct('Bin bags', { variants: ['35 l', '120 l'] });
    const { user, section } = await openList(seedList());
    const question = () => screen.queryByRole('group', { name: 'Which variant of “Bin bags”?' });

    // The product of a name entered asks too; without a default, the first variant has the focus.
    await user.type(field(), 'bin bags{Enter}');
    expect(await screen.findByRole('button', { name: '35 l' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(question()).toBeNull();
    expect(field()).toHaveFocus();
    await user.type(field(), '{Enter}');
    await user.click(await screen.findByRole('button', { name: '120 l' }));
    await within(section).findByRole('checkbox', { name: 'Bin bags · 120 l' });

    await user.type(field(), 'bin bags{Enter}');
    await screen.findByRole('group', { name: 'Which variant of “Bin bags”?' });
    await user.type(field(), 's');
    expect(question()).toBeNull();
    await user.clear(field());
    await user.type(field(), 'bin bags{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Any' }));

    await waitFor(() =>
      expect(within(section).getAllByRole('checkbox', { name: /^Bin bags/ })).toHaveLength(2),
    );
    expect(bodies.map(({ variant }) => variant)).toEqual(['120 l', undefined]);
    expect(bodies[1]).toMatchObject({ productUuid: bags.uuid });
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
  it('edits an item’s details in a dialog, checking what is typed and showing its cost', async () => {
    const dairy = seedCategory('Dairy');
    const entry = seedList();
    seedItem(entry, { name: 'Ham' });
    const { user, section } = await openList(entry);

    await user.click(within(await menuFor(user, 'Ham')).getByRole('menuitem', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit “Ham”' });
    const quantity = within(dialog).getByLabelText('Quantity');
    const price = within(dialog).getByLabelText('Price per unit');
    expect(quantity).toHaveValue('1');
    await user.clear(quantity);
    await user.type(quantity, '2 kg');
    await user.type(price, '24.995');
    await user.type(within(dialog).getByLabelText('Note'), 'Sliced');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Dairy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(within(dialog).getByText('Please provide a quantity such as 1.5')).toBeVisible();
    expect(within(dialog).getByText('Please provide a price such as 12.50')).toBeVisible();
    await user.clear(quantity);
    await user.type(quantity, '0,5');
    await user.click(within(dialog).getByRole('combobox', { name: 'Unit' }));
    await user.click(screen.getByRole('option', { name: 'kg' }));
    await user.clear(price);
    await user.type(price, '24,99');
    // Half a grosz rounds up: 0.5 × 24.99 = 12.495.
    expect(within(dialog).getByText(/^Total: PLN\s12\.50$/)).toBeVisible();
    expect(within(dialog).getByText('PLN/kg')).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(entry.items[0]).toMatchObject({
      quantity: 0.5,
      unit: 'KG',
      description: 'Sliced',
      unitPriceMinor: 2499,
      categoryUuid: dairy.uuid,
    });
    expect(groups(section)).toEqual([['Dairy', ['Ham']]]);
    expect(within(section).getByRole('checkbox', { name: 'Ham' })).toHaveAccessibleDescription(
      /^0\.5 kg · PLN\s24\.99\/kg · Sliced$/,
    );
    expect(within(section).getByText(/^PLN\s12\.50$/)).toBeVisible();
  });

  it('changes an item’s variant, suggesting its product’s, and removes it', async () => {
    const bags = seedProduct('Bin bags', { variants: ['35 l', '60 l'] });
    const entry = seedList();
    seedItem(entry, { name: 'Bin bags', variant: '35 l', productUuid: bags.uuid });
    const { user, section } = await openList(entry);

    await user.click(
      within(await menuFor(user, 'Bin bags · 35 l')).getByRole('menuitem', { name: 'Edit' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Edit “Bin bags · 35 l”' });
    const variant = within(dialog).getByRole('combobox', { name: 'Variant' });
    expect(variant).toHaveValue('35 l');
    await user.click(variant);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      '35 l',
      '60 l',
    ]);
    await user.click(screen.getByRole('option', { name: '60 l' }));
    expect(variant).toHaveValue('60 l');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(entry.items[0].variant).toBe('60 l');
    expect(within(section).getByRole('checkbox', { name: 'Bin bags · 60 l' })).toBeInTheDocument();

    await user.click(
      within(await menuFor(user, 'Bin bags · 60 l')).getByRole('menuitem', { name: 'Edit' }),
    );
    const again = screen.getByRole('dialog', { name: 'Edit “Bin bags · 60 l”' });
    await user.click(within(again).getByRole('combobox', { name: 'Variant' }));
    await user.paste('x'.repeat(31));
    await user.click(within(again).getByRole('button', { name: 'Save' }));
    expect(
      within(again).getByText('Please provide a variant that is at most 32 characters long'),
    ).toBeVisible();
    await user.clear(within(again).getByRole('combobox', { name: 'Variant' }));
    await user.click(within(again).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(entry.items[0].variant).toBeNull();
    expect(within(section).getByRole('checkbox', { name: 'Bin bags' })).toBeInTheDocument();
  });

  it('shows the API’s refusal of a price on the price field', async () => {
    server.use(
      http.patch(api('/shopping-lists/:listUuid/items/:itemUuid'), () =>
        errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
          'body.unitPriceMinor': { message: 'Please provide a price of at most 999999999' },
        }),
      ),
    );
    const entry = seedList();
    seedItem(entry, { name: 'Ham' });
    const { user } = await openList(entry);

    await user.click(within(await menuFor(user, 'Ham')).getByRole('menuitem', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit “Ham”' });
    await user.type(within(dialog).getByLabelText('Price per unit'), '5');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(
      await within(dialog).findByText('Please provide a price of at most 999999999'),
    ).toBeVisible();
    expect(within(dialog).getByLabelText('Price per unit')).toHaveAttribute('aria-invalid', 'true');
  });

  it('moves an item to another category from its menu', async () => {
    const { entry, bakery } = seedGroceries();
    const { user, section } = await openList(entry);

    await user.click(
      within(await menuFor(user, 'Butter')).getByRole('menuitem', { name: 'Move to a category' }),
    );
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Dairy' })).toHaveClass('Mui-selected');
    expect(iconIn(within(menu).getByRole('menuitem', { name: 'Dairy' }))).toBe('DAIRY');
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
