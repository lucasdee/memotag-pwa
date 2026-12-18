import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import type { QueryClient } from '@tanstack/react-query';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import {
  api,
  authoredBy,
  mockApi,
  otherUsers,
  seedList,
  type MockList,
  updatedBy,
} from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import { listDrafts } from '../../utils/memoDrafts';
import { listKey } from '../../hooks/useShoppingLists';
import type { ShoppingListUpdateRequest } from '../../api/types';

// jsdom can't type into Milkdown; the markdown tests cover the real editor.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

beforeEach(() => {
  mockApi.session = true;
});

const bob = otherUsers[0];
const DESCRIPTION = 'Description (optional)';

const renderEditor = (listUuid: string) =>
  renderWithProviders(<AppRoutes />, { route: `/shopping-lists/${listUuid}/edit` });

/** Renders the editor for `entry` and waits until its form is shown. */
const openEditor = async (entry: MockList) => {
  const result = renderEditor(entry.list.uuid);
  await screen.findByRole('heading', { name: 'Edit list' });
  return result;
};

const save = (user: Awaited<ReturnType<typeof openEditor>>['user']) =>
  user.click(screen.getByRole('button', { name: 'Save changes' }));

const draftOf = (entry: MockList) => listDrafts.read(mockApi.user.uuid, entry.list.uuid);

const refetch = (queryClient: QueryClient, entry: MockList) =>
  act(() => queryClient.refetchQueries({ queryKey: listKey(entry.list.uuid) }));

/** Records the bodies patched to /shopping-lists/:listUuid; the default handler still answers. */
const capturePatch = () => {
  const bodies: ShoppingListUpdateRequest[] = [];
  server.use(
    http.patch(api('/shopping-lists/:listUuid'), async ({ request }) => {
      bodies.push((await request.clone().json()) as ShoppingListUpdateRequest);
      return undefined;
    }),
  );
  return bodies;
};

describe('ShoppingListEditorPage', () => {
  it('shows a spinner, then the list in a form', async () => {
    const entry = seedList({ title: 'Groceries', description: 'Weekly', tags: ['home'] });
    renderEditor(entry.list.uuid);

    expect(
      await screen.findByRole('progressbar', { name: 'Loading the list' }),
    ).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Edit list' });
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(screen.getByLabelText(DESCRIPTION)).toHaveValue('Weekly');
    expect(screen.getByText('home')).toBeInTheDocument();
  });

  it('saves the changes with the version they were made to, and returns to the list', async () => {
    const bodies = capturePatch();
    const entry = seedList({
      title: 'Groceries',
      description: 'Weekly',
      role: 'MOD',
      ...authoredBy(bob),
    });
    const { user } = await openEditor(entry);

    await user.clear(screen.getByLabelText(DESCRIPTION));
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'Food{Enter}');
    await save(user);

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(new RegExp(`^/shopping-lists/${entry.list.uuid}$`));
    expect(bodies).toEqual([
      { title: 'Groceries', description: '', tags: ['food'], expectedVersion: 1 },
    ]);
    expect(entry.list).toMatchObject({
      description: '',
      tags: ['food'],
      ...updatedBy(mockApi.user),
    });
  });

  it('sends a USER of someone else’s list to the list instead', async () => {
    const entry = seedList({ title: 'Plan', role: 'USER', ...authoredBy(bob) });
    renderEditor(entry.list.uuid);

    expect(await screen.findByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(new RegExp(`^/shopping-lists/${entry.list.uuid}$`));
  });

  it('keeps the changes as a list draft while typing', async () => {
    const entry = seedList({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), '!');

    expect(draftOf(entry)).toMatchObject({ values: { title: 'Groceries!' }, baseVersion: 1 });
  });

  it('keeps the changes when the list changed meanwhile, and saves them as a new list', async () => {
    const entry = seedList({ title: 'Groceries', description: 'Milk' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText(DESCRIPTION), ' and eggs');
    entry.list = { ...entry.list, description: 'Bread', version: 2 };

    await save(user);

    expect(await screen.findByText(/^This list was changed elsewhere/)).toBeInTheDocument();
    expect(draftOf(entry)?.values.content).toBe('Milk and eggs');
    await user.click(screen.getByRole('button', { name: 'Save as a new list' }));

    expect(
      await screen.findByText('Saved your changes as a new list, “Groceries (copy)”'),
    ).toBeInTheDocument();
    const created = mockApi.lists.at(-1)!.list;
    expect(currentLocation()).toHaveTextContent(`/shopping-lists/${created.uuid}`);
    expect(mockApi.lists.map(({ list }) => list.description)).toEqual(['Bread', 'Milk and eggs']);
    expect(draftOf(entry)).toBeNull();
  });

  it('keeps the changes when the role no longer allows editing, saying they can’t be saved', async () => {
    const entry = seedList({ title: 'Plan', role: 'MOD', ...authoredBy(bob) });
    const { user, queryClient } = await openEditor(entry);
    await user.type(screen.getByLabelText(DESCRIPTION), 'Steps');
    entry.role = 'USER';

    await refetch(queryClient, entry);

    expect(
      await screen.findByText(/^Your changes can’t be saved to this list any more/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByLabelText(DESCRIPTION)).toHaveValue('Steps');
  });

  it('shows a draft kept for a list the user may no longer edit', async () => {
    const entry = seedList({ title: 'Plan', role: 'USER', ...authoredBy(bob) });
    listDrafts.save(mockApi.user.uuid, entry.list.uuid, {
      values: { title: 'Plan', content: 'Kept', tags: [] },
      base: { title: 'Plan', content: '', tags: [] },
      baseVersion: 1,
      savedAt: new Date().toISOString(),
    });
    renderEditor(entry.list.uuid);

    await screen.findByRole('heading', { name: 'Edit list' });
    await waitFor(() => expect(screen.getByLabelText(DESCRIPTION)).toHaveValue('Kept'));
    expect(screen.getByText(/^Your changes can’t be saved to this list any more/)).toBeVisible();
  });
});
