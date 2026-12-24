import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, authoredBy, mockApi, otherUsers, seedMemo, updatedBy } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';
import { findMarkdown } from '../../test/markdown';
import { captureDownloads } from '../../test/downloads';
import { memoKey } from '../../hooks/useMemos';
import type { Role } from '../../api/types';

// Make a copy opens the new-memo editor; jsdom can't run Milkdown.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

beforeEach(() => {
  mockApi.session = true;
});

const bob = otherUsers[0];

const renderMemo = (memoUuid: string, state?: unknown) =>
  renderWithProviders(<AppRoutes />, { route: { pathname: `/memos/${memoUuid}`, state } });

/** The page's own action buttons and links, by name, in order. */
const actions = () =>
  ['Edit', 'Assign', 'Delete'].filter(
    (name) => screen.queryByRole('link', { name }) ?? screen.queryByRole('button', { name }),
  );

describe('MemoPage', () => {
  it('shows a spinner, then a USER the whole memo, read-only', async () => {
    const content = Array.from({ length: 30 }, (_, i) => `Line ${i + 1}`).join('\n\n');
    const entry = seedMemo({
      title: 'Plan',
      content,
      tags: ['work'],
      role: 'USER',
      ...authoredBy(bob),
      ...updatedBy(bob),
    });
    renderMemo(entry.memo.uuid);

    expect(await screen.findByRole('progressbar', { name: 'Loading memo' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/^Created /)).toHaveTextContent(/ by Bob Builder \(@bob\)$/);
    expect(screen.getByText(/^Modified /)).toHaveTextContent(/ by Bob Builder \(@bob\)$/);
    expect(screen.getByText('Your role: USER')).toBeInTheDocument();
    const markdown = await findMarkdown();
    expect(markdown).toHaveTextContent('Line 1');
    expect(markdown).toHaveTextContent('Line 30');
    expect(document.querySelector('[data-overflowing]')).not.toBeInTheDocument();
    const tags = screen.getByRole('list', { name: 'Tags' });
    expect(within(tags).getByText('work')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(actions()).toEqual([]);
  });

  it('tells the author they wrote the memo, without their role on it', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'ADMIN' });
    renderMemo(entry.memo.uuid);
    await screen.findByRole('heading', { name: 'Plan', level: 1 });

    expect(screen.getByText(/^Created /)).toHaveTextContent(/ by You$/);
    expect(screen.queryByText(/^Your role/)).not.toBeInTheDocument();
  });

  it.each<[Role, boolean, string[]]>([
    ['ADMIN', false, ['Edit', 'Assign', 'Delete']],
    ['MOD', false, ['Edit', 'Assign']],
    ['USER', false, []],
    ['USER', true, ['Edit', 'Delete']],
    ['MOD', true, ['Edit', 'Assign', 'Delete']],
  ])('offers a %s (author: %s) %j', async (role, author, expected) => {
    const entry = seedMemo({ title: 'Plan', role, ...(author ? {} : authoredBy(bob)) });
    renderMemo(entry.memo.uuid);
    await screen.findByRole('heading', { name: 'Plan' });

    expect(actions()).toEqual(expected);
  });

  it('opens the editor from Edit', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = renderMemo(entry.memo.uuid);

    await user.click(await screen.findByRole('link', { name: 'Edit' }));

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
  });

  it('opens a new memo with the memo’s values from Make a copy, also for a USER', async () => {
    const entry = seedMemo({
      title: 'Groceries',
      content: 'Milk',
      tags: ['home'],
      role: 'USER',
      ...authoredBy(bob),
    });
    const { user } = renderMemo(entry.memo.uuid);

    await user.click(await screen.findByRole('link', { name: 'Make a copy' }));

    expect(await screen.findByRole('heading', { name: 'New memo' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/memos/new');
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries (copy)');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk');
    expect(screen.getByText('home')).toBeInTheDocument();
  });

  it('downloads the memo in the format picked, also for a USER', async () => {
    const downloads = captureDownloads();
    const entry = seedMemo({
      title: 'Groceries',
      content: '- Milk\n- Eggs',
      tags: ['home', 'urgent'],
      role: 'USER',
      ...authoredBy(bob),
    });
    const { user } = renderMemo(entry.memo.uuid);

    await user.click(await screen.findByRole('button', { name: 'Download' }));
    await user.click(screen.getByRole('menuitem', { name: 'Title as a heading' }));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Download' }));
    await user.click(screen.getByRole('menuitem', { name: 'Title and tags as front matter' }));

    expect(await downloads()).toEqual([
      { name: 'Groceries.md', text: '# Groceries\n\n- Milk\n- Eggs\n' },
      {
        name: 'Groceries.md',
        text: '---\ntitle: "Groceries"\ntags: ["home","urgent"]\n---\n\n- Milk\n- Eggs\n',
      },
    ]);
  });

  it('shows a message passed to it, e.g. after saving', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    renderMemo(entry.memo.uuid, { notice: 'Saved “Groceries”' });

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
  });

  it('assigns the memo in a dialog, confirms it and lists the new assignee', async () => {
    const entry = seedMemo({ title: 'Plan' });
    const { user } = renderMemo(entry.memo.uuid);
    const section = await screen.findByRole('region', { name: 'Shared with' });
    await within(section).findByRole('list', { name: 'Assignees' });

    await user.click(screen.getByRole('button', { name: 'Assign' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('combobox', { name: 'User' }), 'bob');
    await user.click(await screen.findByRole('option', { name: 'Bob Builder (@bob)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Assigned to Bob Builder (@bob) as USER')).toBeInTheDocument();
    await waitForNoDialog();
    expect(entry.assignees).toHaveLength(1);
    expect(await within(section).findByText('Bob Builder (@bob)')).toBeInTheDocument();
  });

  it('deletes the memo after confirming, then returns to the list', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = renderMemo(entry.memo.uuid);

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/memos$/);
    expect(mockApi.memos).toEqual([]);
  });

  it('shows who the memo is shared with, and returns to the list after leaving it', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'USER', ...authoredBy(bob) });
    const { user } = renderMemo(entry.memo.uuid);

    const section = await screen.findByRole('region', { name: 'Shared with' });
    const list = await within(section).findByRole('list', { name: 'Assignees' });
    expect(within(list).getByText('Bob Builder (@bob)')).toBeInTheDocument();
    expect(await within(list).findByText('Alice Liddell (@alice)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText('You left “Plan”')).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/memos$/);
  });

  it('says so when the memo does not exist or is not shared with the user', async () => {
    renderMemo('00000000-0000-4000-8000-999999999999');

    expect(
      await screen.findByText('This memo doesn’t exist, or you don’t have access to it.'),
    ).toBeInTheDocument();
  });

  it('shows other load errors with a retry button', async () => {
    let fail = true;
    server.use(
      http.get(api('/memos/:memoUuid'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    const entry = seedMemo({ title: 'Back again' });
    const { user } = renderMemo(entry.memo.uuid);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the memo. Something went wrong on the server.',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Back again' })).toBeInTheDocument();
  });

  it('links back to the list', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = renderMemo(entry.memo.uuid);

    await user.click(await screen.findByRole('link', { name: 'Back to memos' }));

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
  });

  it('keeps showing the memo when refreshing it fails', async () => {
    const entry = seedMemo({ title: 'Plan', content: 'Steps' });
    const { queryClient } = renderMemo(entry.memo.uuid);
    await screen.findByRole('heading', { name: 'Plan', level: 1 });
    server.use(
      http.get(api('/memos/:memoUuid'), () =>
        HttpResponse.json({ message: 'Down for a moment' }, { status: 500 }),
      ),
    );

    await act(() => queryClient.refetchQueries({ queryKey: memoKey(entry.memo.uuid) }));

    expect(await screen.findByText(/^Could not refresh the memo/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
  });
});
