import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { AppRoutes } from '../../App';
import i18n from '../../i18n/i18n';
import { server } from '../../test/server';
import { api, errorResponse, mockApi, seedCategory, seedProduct } from '../../test/handlers';
import { renderWithProviders, waitForNoDialog } from '../../test/renderWithProviders';
import type { CategoryIcon, Role } from '../../api/types';

const renderCategories = async (role: Role = 'MOD') => {
  mockApi.session = true;
  mockApi.user = { ...mockApi.user, role };
  const result = renderWithProviders(<AppRoutes />, { route: '/settings/categories' });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

/** The names the list shows, in its order. */
const shownNames = async () =>
  within(await screen.findByRole('list', { name: 'Categories' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

/** The icon the list shows with a category, or null. It is decorative, so it has no role. */
const shownIcon = async (name: string) =>
  within(await screen.findByRole('list', { name: 'Categories' }))
    .getAllByRole('listitem')
    .find((item) => item.textContent === name)
    ?.querySelector('[data-icon]')
    ?.getAttribute('data-icon') ?? null;

/** The names the fake API holds, in their order. */
const storedNames = () => mockApi.categories.map(({ name }) => name);

const newCategoryField = () => screen.findByRole('textbox', { name: 'New category' });

describe('CategorySettingsPage', () => {
  it('shows a USER the categories in their order, with their icons, without ways to change them', async () => {
    seedCategory('Produce', 'VEGETABLES');
    seedCategory('Dairy');
    await renderCategories('USER');

    expect(await shownNames()).toEqual(['Produce', 'Dairy']);
    expect(await shownIcon('Produce')).toBe('VEGETABLES');
    expect(await shownIcon('Dairy')).toBeNull();
    expect(screen.getByText(/Only MODs and administrators can change them\./)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Drag|Move|Edit|Delete/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'New category' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Icon' })).not.toBeInTheDocument();
  });

  it('shows only the name for an icon the API added after this version of the app', async () => {
    seedCategory('Hardware', 'TOOLS' as CategoryIcon);
    await renderCategories('USER');

    expect(await shownNames()).toEqual(['Hardware']);
    expect(await shownIcon('Hardware')).toBeNull();
  });

  it.each(['USER', 'MOD'] as const)('says when there are no categories, to a %s', async (role) => {
    await renderCategories(role);

    expect(await screen.findByText('No categories yet.')).toBeVisible();
  });

  it('lets a MOD add a category, trimmed, at the end', async () => {
    seedCategory('Produce');
    const { user } = await renderCategories();

    await user.type(await newCategoryField(), '  Dairy ');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(async () => expect(await shownNames()).toEqual(['Produce', 'Dairy']));
    expect(await newCategoryField()).toHaveValue('');
    expect(mockApi.categories[1].icon).toBeNull();
  });

  it('lets a MOD add a category with an icon, and starts the next one without', async () => {
    const { user } = await renderCategories();

    await user.type(await newCategoryField(), 'Dairy');
    await user.click(screen.getByRole('combobox', { name: 'Icon' }));
    await user.click(screen.getByRole('option', { name: 'Dairy' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(async () => expect(await shownIcon('Dairy')).toBe('DAIRY'));
    expect(mockApi.categories).toEqual([expect.objectContaining({ name: 'Dairy', icon: 'DAIRY' })]);
    expect(screen.getByRole('combobox', { name: 'Icon' })).not.toHaveTextContent('Dairy');
  });

  it('checks a new name, and shows one that is taken', async () => {
    seedCategory('Café');
    const { user } = await renderCategories();
    const field = await newCategoryField();

    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(field).toHaveAccessibleDescription(
      'Please provide a name that is at least 1 character long',
    );

    await user.type(field, 'cafe');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(field).toHaveAccessibleDescription('A category with this name already exists'),
    );
    expect(storedNames()).toEqual(['Café']);
  });

  it('moves categories up and down', async () => {
    seedCategory('A');
    seedCategory('B');
    seedCategory('C');
    const { user } = await renderCategories();

    expect(await screen.findByRole('button', { name: 'Move A up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move C down' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Move C up' }));
    await waitFor(() => expect(storedNames()).toEqual(['A', 'C', 'B']));
    expect(await shownNames()).toEqual(['A', 'C', 'B']);

    await user.click(screen.getByRole('button', { name: 'Move A down' }));
    await waitFor(() => expect(storedNames()).toEqual(['C', 'A', 'B']));
    expect(await shownNames()).toEqual(['C', 'A', 'B']);
  });

  it('says so, and shows the categories again, when they changed meanwhile', async () => {
    seedCategory('A');
    seedCategory('B');
    const { user } = await renderCategories();
    await shownNames();
    // Added by someone else after the page loaded them.
    seedCategory('C');

    await user.click(screen.getByRole('button', { name: 'Move B up' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the change. The categories were changed meanwhile; load them again to order them',
    );
    await waitFor(async () => expect(await shownNames()).toEqual(['A', 'B', 'C']));
    expect(storedNames()).toEqual(['A', 'B', 'C']);
  });

  it('gives the drag handles instructions in the app’s language', async () => {
    seedCategory('A');
    await renderCategories();

    expect(await screen.findByRole('button', { name: 'Drag A' })).toHaveAccessibleDescription(
      'To move a category, press Space or Enter on its handle, move it with the arrow keys, and press Space or Enter again to drop it, or Escape to cancel.',
    );
  });

  it('changes a category’s name and icon', async () => {
    seedCategory('Dairy');
    const { user } = await renderCategories();

    await user.click(await screen.findByRole('button', { name: 'Edit Dairy' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit “Dairy”' });
    const field = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.clear(field);
    await user.type(field, 'Milk & eggs');
    await user.click(within(dialog).getByRole('combobox', { name: 'Icon' }));
    await user.click(screen.getByRole('option', { name: 'Dairy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(await shownNames()).toEqual(['Milk & eggs']);
    expect(await shownIcon('Milk & eggs')).toBe('DAIRY');
  });

  it('takes a category’s icon away, keeping a name another MOD gave it meanwhile', async () => {
    const dairy = seedCategory('Dairy', 'DAIRY');
    const { user } = await renderCategories();

    await user.click(await screen.findByRole('button', { name: 'Edit Dairy' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit “Dairy”' });
    dairy.name = 'Milk';
    await user.click(within(dialog).getByRole('combobox', { name: 'Icon' }));
    await user.click(screen.getByRole('option', { name: 'No icon' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitForNoDialog();
    expect(mockApi.categories[0]).toEqual(expect.objectContaining({ name: 'Milk', icon: null }));
    expect(await shownIcon('Milk')).toBeNull();
  });

  it('names the icons in the app’s language', async () => {
    await i18n.changeLanguage('pl');
    mockApi.session = true;
    mockApi.user = { ...mockApi.user, role: 'MOD' };
    const { user } = renderWithProviders(<AppRoutes />, { route: '/settings/categories' });

    await user.click(await screen.findByRole('combobox', { name: 'Ikona' }));

    expect(screen.getByRole('option', { name: 'Ryby i owoce morza' })).toBeVisible();
  });

  it('deletes a category after asking, leaving its products without one', async () => {
    const dairy = seedCategory('Dairy');
    seedProduct('Milk', { categoryUuid: dairy.uuid });
    const { user } = await renderCategories();

    await user.click(await screen.findByRole('button', { name: 'Delete Dairy' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Dairy”?' });
    expect(dialog).toHaveTextContent('Its products stay, without a category.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForNoDialog();
    expect(await screen.findByText('No categories yet.')).toBeVisible();
    expect(mockApi.products[0].categoryUuid).toBeNull();
  });

  it('offers to retry when the categories cannot be loaded', async () => {
    seedCategory('Dairy');
    server.use(
      http.get(
        api('/shopping-categories'),
        () => errorResponse(500, 'INTERNAL_ERROR', 'Internal server error'),
        { once: true },
      ),
    );
    const { user } = await renderCategories('USER');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load the categories.');
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await shownNames()).toEqual(['Dairy']);
  });
});
