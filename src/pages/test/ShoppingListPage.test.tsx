import { beforeEach, describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, authoredBy, mockApi, otherUsers, seedList, updatedBy } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';
import { findMarkdown } from '../../test/markdown';
import { listKey } from '../../hooks/useShoppingLists';
import type { Role } from '../../api/types';

beforeEach(() => {
  mockApi.session = true;
});

const bob = otherUsers[0];

const renderList = (listUuid: string, state?: unknown) =>
  renderWithProviders(<AppRoutes />, {
    route: { pathname: `/shopping-lists/${listUuid}`, state },
  });

/** The page's own action buttons and links, by name, in order. */
const actions = () =>
  ['Edit', 'Assign', 'Delete'].filter(
    (name) => screen.queryByRole('link', { name }) ?? screen.queryByRole('button', { name }),
  );

describe('ShoppingListPage', () => {
  it('shows a spinner, then a USER the list with its description and tags, read-only', async () => {
    const entry = seedList({
      title: 'Groceries',
      description: 'For the **weekend**',
      tags: ['home'],
      role: 'USER',
      ...authoredBy(bob),
      ...updatedBy(bob),
    });
    renderList(entry.list.uuid);

    expect(
      await screen.findByRole('progressbar', { name: 'Loading the list' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Groceries', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/^Created /)).toHaveTextContent(/ by Bob Builder \(@bob\)$/);
    expect(screen.getByText(/^Modified /)).toHaveTextContent(/ by Bob Builder \(@bob\)$/);
    expect(screen.getByText('Your role: USER')).toBeInTheDocument();
    expect(await findMarkdown()).toHaveTextContent('For the weekend');
    expect(within(screen.getByRole('list', { name: 'Tags' })).getByText('home')).toBeVisible();
    expect(actions()).toEqual([]);
  });

  it('shows no description when the list has none', async () => {
    const entry = seedList({ title: 'Groceries' });
    renderList(entry.list.uuid);
    await screen.findByRole('heading', { name: 'Groceries', level: 1 });

    expect(document.querySelector('.ProseMirror')).not.toBeInTheDocument();
  });

  it.each<[Role, boolean, string[]]>([
    ['ADMIN', false, ['Edit', 'Assign', 'Delete']],
    ['MOD', false, ['Edit', 'Assign']],
    ['USER', false, []],
    ['USER', true, ['Edit', 'Delete']],
  ])('offers a %s (author: %s) %j', async (role, author, expected) => {
    const entry = seedList({ title: 'Plan', role, ...(author ? {} : authoredBy(bob)) });
    renderList(entry.list.uuid);
    await screen.findByRole('heading', { name: 'Plan', level: 1 });

    expect(actions()).toEqual(expected);
  });

  it('opens the editor from Edit', async () => {
    const entry = seedList({ title: 'Groceries' });
    const { user } = renderList(entry.list.uuid);

    await user.click(await screen.findByRole('link', { name: 'Edit' }));

    expect(await screen.findByRole('heading', { name: 'Edit list' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(`/shopping-lists/${entry.list.uuid}/edit`);
  });

  it('shows a message passed to it, e.g. after saving', async () => {
    const entry = seedList({ title: 'Groceries' });
    renderList(entry.list.uuid, { notice: 'Saved “Groceries”' });

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
  });

  it('assigns the list in a dialog and lists the new assignee', async () => {
    const entry = seedList({ title: 'Plan' });
    const { user } = renderList(entry.list.uuid);
    const section = await screen.findByRole('region', { name: 'Shared with' });
    await within(section).findByRole('list', { name: 'Assignees' });

    await user.click(screen.getByRole('button', { name: 'Assign' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Can read the list and check items')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('combobox', { name: 'User' }), 'bob');
    await user.click(await screen.findByRole('option', { name: 'Bob Builder (@bob)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Assigned to Bob Builder (@bob) as USER')).toBeInTheDocument();
    await waitForNoDialog();
    expect(entry.assignees).toEqual([{ userUuid: bob.uuid, role: 'USER' }]);
    expect(await within(section).findByText('Bob Builder (@bob)')).toBeInTheDocument();
  });

  it('deletes the list after confirming, then returns to the lists', async () => {
    const entry = seedList({ title: 'Groceries' });
    const { user } = renderList(entry.list.uuid);

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete “Groceries”?' });
    expect(dialog).toHaveTextContent('The list is deleted for everyone it is shared with.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/shopping-lists$/);
    expect(mockApi.lists).toEqual([]);
  });

  it('returns to the lists after leaving the list', async () => {
    const entry = seedList({ title: 'Plan', role: 'USER', ...authoredBy(bob) });
    const { user } = renderList(entry.list.uuid);
    const section = await screen.findByRole('region', { name: 'Shared with' });
    expect(await within(section).findByText('Alice Liddell (@alice)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText('You left “Plan”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/shopping-lists$/);
    expect(mockApi.lists).toEqual([]);
  });

  it('says so when the list does not exist or is not shared with the user', async () => {
    renderList('00000000-0000-4000-9000-999999999999');

    expect(
      await screen.findByText('This list doesn’t exist, or you don’t have access to it.'),
    ).toBeInTheDocument();
  });

  it('shows other load errors with a retry button', async () => {
    let fail = true;
    server.use(
      http.get(api('/shopping-lists/:listUuid'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    const entry = seedList({ title: 'Back again' });
    const { user } = renderList(entry.list.uuid);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the list. Something went wrong on the server.',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Back again' })).toBeInTheDocument();
  });

  it('keeps showing the list when refreshing it fails', async () => {
    const entry = seedList({ title: 'Plan' });
    const { queryClient } = renderList(entry.list.uuid);
    await screen.findByRole('heading', { name: 'Plan', level: 1 });
    server.use(
      http.get(api('/shopping-lists/:listUuid'), () =>
        HttpResponse.json({ message: 'Down for a moment' }, { status: 500 }),
      ),
    );

    await act(() => queryClient.refetchQueries({ queryKey: listKey(entry.list.uuid) }));

    expect(await screen.findByText(/^Could not refresh the list/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
  });

  it('links back to the lists', async () => {
    const entry = seedList({ title: 'Groceries' });
    const { user } = renderList(entry.list.uuid);

    await user.click(await screen.findByRole('link', { name: 'Back to shopping lists' }));

    expect(await screen.findByRole('heading', { name: 'Shopping lists' })).toBeInTheDocument();
  });
});
