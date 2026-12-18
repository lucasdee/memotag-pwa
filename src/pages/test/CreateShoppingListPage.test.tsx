import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi, seedList } from '../../test/handlers';
import { listDrafts } from '../../utils/memoDrafts';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import type { ShoppingListCreateRequest } from '../../api/types';

// jsdom can't type into Milkdown; the markdown tests cover the real editor.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

beforeEach(() => {
  mockApi.session = true;
});

const renderCreate = async () => {
  const result = renderWithProviders(<AppRoutes />, { route: '/shopping-lists/new' });
  await screen.findByRole('heading', { name: 'New list' });
  return result;
};

const submit = (user: Awaited<ReturnType<typeof renderCreate>>['user']) =>
  user.click(screen.getByRole('button', { name: 'Create list' }));

/** Records the bodies posted to /shopping-lists/create; the default handler still answers. */
const captureCreate = () => {
  const bodies: ShoppingListCreateRequest[] = [];
  server.use(
    http.post(api('/shopping-lists/create'), async ({ request }) => {
      bodies.push((await request.clone().json()) as ShoppingListCreateRequest);
      return undefined;
    }),
  );
  return bodies;
};

describe('CreateShoppingListPage', () => {
  it('needs a title, but no description', async () => {
    const bodies = captureCreate();
    const { user } = await renderCreate();

    await submit(user);

    expect(screen.getByText(/title that is at least 3/)).toBeInTheDocument();
    expect(screen.queryByText(/description that/)).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('creates the list and opens it with a confirmation', async () => {
    const bodies = captureCreate();
    const { user } = await renderCreate();

    await user.type(screen.getByLabelText('Title'), '  Weekend ');
    await user.type(screen.getByLabelText('Description (optional)'), 'For the trip');
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'Home{Enter}');
    await submit(user);

    expect(await screen.findByText('Created “Weekend”')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Weekend', level: 1 })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(`/shopping-lists/${mockApi.lists[0].list.uuid}`);
    expect(bodies).toEqual([{ title: 'Weekend', description: 'For the trip', tags: ['home'] }]);
  });

  it('suggests the tags on the user’s lists', async () => {
    seedList({ tags: ['groceries'] });
    const { user } = await renderCreate();

    await user.click(screen.getByRole('combobox', { name: 'Tags' }));

    expect(await screen.findByRole('option', { name: 'groceries' })).toBeInTheDocument();
  });

  it('keeps what was typed as a list draft, and asks before leaving with it', async () => {
    const { user } = await renderCreate();

    await user.type(screen.getByLabelText('Title'), 'Groceries');

    expect(listDrafts.read(mockApi.user.uuid, null)?.values.title).toBe('Groceries');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Discard changes' }));

    expect(await screen.findByRole('heading', { name: 'Shopping lists' })).toBeInTheDocument();
    expect(listDrafts.read(mockApi.user.uuid, null)).toBeNull();
  });
});
