import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi, otherUsers, seedCategory, seedProduct } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';

beforeEach(() => {
  mockApi.session = true;
});

const renderMyProducts = async () => {
  const result = renderWithProviders(<AppRoutes />, { route: '/shopping-lists/products' });
  await screen.findByRole('heading', { name: 'My products', level: 1 });
  return result;
};

/** Each product the list shows, as its name and category. */
const shownProducts = async () =>
  within(await screen.findByRole('list', { name: 'My products' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('MyProductsPage', () => {
  it('shows only the user’s own products, which a USER may change', async () => {
    const dairy = seedCategory('Dairy');
    seedProduct('Oat milk', { source: 'CUSTOM', categoryUuid: dairy.uuid });
    seedProduct('Ham', { source: 'CUSTOM', unit: 'KG' });
    seedProduct('Milk');
    seedProduct('Bob’s tea', { source: 'CUSTOM', ownerUuid: otherUsers[0].uuid });
    await renderMyProducts();

    // A unit other than pieces is shown with the category.
    expect(await shownProducts()).toEqual(['HamNo category · kg', 'Oat milkDairy']);
    expect(screen.getByText(/^Products only you can pick/)).toBeVisible();
    expect(screen.queryByText(/Only MODs/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit Oat milk' })).toBeVisible();
  });

  it('adds a product of the user’s own', async () => {
    const { user } = await renderMyProducts();
    expect(await screen.findByText('You have no products of your own yet.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Add product' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Tofu');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(await shownProducts()).toEqual(['TofuNo category']);
    expect(mockApi.products).toEqual([
      expect.objectContaining({
        name: 'Tofu',
        unit: 'PIECE',
        source: 'CUSTOM',
        ownerUuid: mockApi.user.uuid,
      }),
    ]);
  });

  it('changes the unit a product’s items start with', async () => {
    seedProduct('Ham', { source: 'CUSTOM' });
    const { user } = await renderMyProducts();

    await user.click(await screen.findByRole('button', { name: 'Edit Ham' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('combobox', { name: 'Default unit' })).toHaveTextContent('pc');
    await user.click(within(dialog).getByRole('combobox', { name: 'Default unit' }));
    await user.click(screen.getByRole('option', { name: 'kg' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(mockApi.products[0]).toMatchObject({ name: 'Ham', unit: 'KG' });
    expect(await shownProducts()).toEqual(['HamNo category · kg']);
  });

  it('adds a product with variants, merging duplicates, and one of them as the default', async () => {
    const { user } = await renderMyProducts();

    await user.click(await screen.findByRole('button', { name: 'Add product' }));
    const dialog = screen.getByRole('dialog');
    const defaultVariant = within(dialog).getByRole('combobox', { name: 'Default variant' });
    expect(defaultVariant).toHaveAttribute('aria-disabled', 'true');
    await user.type(within(dialog).getByLabelText('Name'), 'Bin bags');
    await user.type(
      within(dialog).getByRole('combobox', { name: 'Variants' }),
      ' 35 l{Enter}60 l{Enter}60 L{Enter}',
    );
    expect(within(dialog).getByRole('button', { name: '35 l' })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: '60 L' })).toBeNull();
    await user.click(defaultVariant);
    await user.click(screen.getByRole('option', { name: '60 l' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(mockApi.products[0]).toMatchObject({
      name: 'Bin bags',
      variants: ['35 l', '60 l'],
      defaultVariant: '60 l',
    });
  });

  it('removes the default with its variant, and says when there are too many', async () => {
    seedProduct('Bin bags', {
      source: 'CUSTOM',
      variants: ['35 l', '60 l'],
      defaultVariant: '60 l',
    });
    const { user } = await renderMyProducts();

    await user.click(await screen.findByRole('button', { name: 'Edit Bin bags' }));
    const dialog = screen.getByRole('dialog');
    const defaultVariant = within(dialog).getByRole('combobox', { name: 'Default variant' });
    expect(defaultVariant).toHaveTextContent('60 l');
    const variants = within(dialog).getByRole('combobox', { name: 'Variants' });
    // Backspace in the empty field removes the last chip.
    await user.type(variants, '{Backspace}');
    // An empty select shows nothing, like the category's.
    expect(defaultVariant).not.toHaveTextContent('60 l');
    // 35 l and 19 more make 20; the next is one too many, and isn't added.
    for (let litres = 1; litres <= 20; litres++) await user.type(variants, `${litres}0 l{Enter}`);
    expect(within(dialog).getByText('Please provide at most 20 variants')).toBeVisible();
    await user.type(variants, '{Backspace}');
    expect(within(dialog).queryByText('Please provide at most 20 variants')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(mockApi.products[0].variants).toHaveLength(19);
    expect(mockApi.products[0]).toMatchObject({ defaultVariant: null });
  });

  it('is linked from the shopping lists, and links back to them', async () => {
    const { user } = renderWithProviders(<AppRoutes />, { route: '/shopping-lists' });

    await user.click(await screen.findByRole('link', { name: 'My products' }));
    expect(currentLocation()).toHaveTextContent('/shopping-lists/products');
    await user.click(await screen.findByRole('link', { name: 'Back to shopping lists' }));

    expect(await screen.findByRole('heading', { name: 'Shopping lists' })).toBeVisible();
  });
});
