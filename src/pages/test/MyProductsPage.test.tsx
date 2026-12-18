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
    seedProduct('Milk');
    seedProduct('Bob’s tea', { source: 'CUSTOM', ownerUuid: otherUsers[0].uuid });
    await renderMyProducts();

    expect(await shownProducts()).toEqual(['Oat milkDairy']);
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
      expect.objectContaining({ name: 'Tofu', source: 'CUSTOM', ownerUuid: mockApi.user.uuid }),
    ]);
  });

  it('is linked from the shopping lists, and links back to them', async () => {
    const { user } = renderWithProviders(<AppRoutes />, { route: '/shopping-lists' });

    await user.click(await screen.findByRole('link', { name: 'My products' }));
    expect(currentLocation()).toHaveTextContent('/shopping-lists/products');
    await user.click(await screen.findByRole('link', { name: 'Back to shopping lists' }));

    expect(await screen.findByRole('heading', { name: 'Shopping lists' })).toBeVisible();
  });
});
