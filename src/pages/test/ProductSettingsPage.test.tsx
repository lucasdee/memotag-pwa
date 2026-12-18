import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi, seedCategory, seedProduct } from '../../test/handlers';
import { renderWithProviders, waitForNoDialog } from '../../test/renderWithProviders';
import type { Role } from '../../api/types';

const renderProducts = async (role: Role = 'MOD') => {
  mockApi.session = true;
  mockApi.user = { ...mockApi.user, role };
  const result = renderWithProviders(<AppRoutes />, { route: '/settings/products' });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

/** Each product the list shows, as its name and category. */
const shownProducts = async () =>
  within(await screen.findByRole('list', { name: 'Products' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

const searchField = () => screen.getByRole('searchbox', { name: 'Find a product' });

describe('ProductSettingsPage', () => {
  it('shows a USER the SYSTEM products with their categories, and nothing to change them', async () => {
    const dairy = seedCategory('Dairy', 'DAIRY');
    seedProduct('Milk', { categoryUuid: dairy.uuid });
    seedProduct('Bread');
    seedProduct('Oat milk', { source: 'CUSTOM' });
    await renderProducts('USER');

    expect(await shownProducts()).toEqual(['BreadNo category', 'MilkDairy']);
    // The category's icon, which is decorative and so has no role.
    const milk = screen.getAllByRole('listitem').find((item) => item.textContent === 'MilkDairy');
    expect(milk?.querySelector('[data-icon="DAIRY"]')).not.toBeNull();
    expect(screen.getByText(/Only MODs and administrators can change them\./)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Add product|Edit|Delete/ })).toBeNull();
  });

  it('searches the products ignoring case and accents, and says when none match', async () => {
    seedProduct('Crème fraîche');
    seedProduct('Bread');
    const { user } = await renderProducts('USER');
    await shownProducts();

    await user.type(searchField(), 'CREME');
    await waitFor(async () => expect(await shownProducts()).toEqual(['Crème fraîcheNo category']));

    await user.type(searchField(), 'xyz');
    expect(await screen.findByText('No products found')).toBeVisible();
  });

  it('says when there are no products yet', async () => {
    await renderProducts();

    expect(await screen.findByText('No products yet.')).toBeVisible();
  });

  it('lets a MOD add a product with a category', async () => {
    seedCategory('Dairy');
    const { user } = await renderProducts();

    await user.click(await screen.findByRole('button', { name: 'Add product' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a product' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' Milk ');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Dairy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(await shownProducts()).toEqual(['MilkDairy']);
    expect(mockApi.products[0]).toMatchObject({ name: 'Milk', source: 'SYSTEM' });
  });

  it('checks the name, and shows one that is taken at the field', async () => {
    seedProduct('Milk');
    const { user } = await renderProducts();

    await user.click(await screen.findByRole('button', { name: 'Add product' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a product' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(name).toHaveAccessibleDescription(
      'Please provide a name that is at least 1 character long',
    );

    await user.type(name, 'MILK');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(name).toHaveAccessibleDescription('A product with this name already exists'),
    );
    expect(mockApi.products).toHaveLength(1);
  });

  it('says so, and stops offering the category, when it was deleted meanwhile', async () => {
    seedCategory('Dairy');
    seedCategory('Bakery');
    const { user } = await renderProducts();

    await user.click(await screen.findByRole('button', { name: 'Add product' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a product' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Milk');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Dairy' }));
    // Deleted by another MOD while the dialog is open.
    mockApi.categories = mockApi.categories.filter(({ name }) => name !== 'Dairy');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Category not found');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await waitFor(() =>
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'No category',
        'Bakery',
      ]),
    );
    expect(mockApi.products).toEqual([]);
  });

  it('changes a product’s name and category, and removes the category', async () => {
    const dairy = seedCategory('Dairy', 'DAIRY');
    seedProduct('Milk');
    const { user } = await renderProducts();

    await user.click(await screen.findByRole('button', { name: 'Edit Milk' }));
    let dialog = await screen.findByRole('dialog', { name: 'Edit “Milk”' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Whole milk');
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    const option = await screen.findByRole('option', { name: 'Dairy' });
    // The category's icon, which is decorative and so has no role.
    expect(option.querySelector('[data-icon="DAIRY"]')).not.toBeNull();
    await user.click(option);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitForNoDialog();
    expect(await shownProducts()).toEqual(['Whole milkDairy']);
    expect(mockApi.products[0].categoryUuid).toBe(dairy.uuid);

    await user.click(screen.getByRole('button', { name: 'Edit Whole milk' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit “Whole milk”' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'No category' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitForNoDialog();
    expect(mockApi.products[0].categoryUuid).toBeNull();
  });

  it('deletes a product after asking', async () => {
    seedProduct('Milk');
    const { user } = await renderProducts();

    await user.click(await screen.findByRole('button', { name: 'Delete Milk' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Milk”?' });
    expect(dialog).toHaveTextContent('It can no longer be picked for a shopping list.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForNoDialog();
    expect(await screen.findByText('No products yet.')).toBeVisible();
  });

  it.each([
    [40, false],
    [41, true],
  ])('shows 40 of %i products, saying there are others: %s', async (count, more) => {
    for (let i = 0; i < count; i++) seedProduct(`Product ${String(i).padStart(2, '0')}`);
    await renderProducts('USER');

    expect(await shownProducts()).toHaveLength(40);
    expect(
      screen.queryByText('Only the first 40 products are shown. Search to find the others.') !==
        null,
    ).toBe(more);
  });
});
