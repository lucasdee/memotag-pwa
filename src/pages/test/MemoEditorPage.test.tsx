import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import {
  api,
  authoredBy,
  mockApi,
  otherUsers,
  seedMemo,
  TEST_PASSWORD,
  type MockMemo,
} from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { findMarkdown } from '../../test/markdown';
import { expireSession } from '../../api/session';
import { readMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';
import { memoKey } from '../../hooks/useMemos';
import type { QueryClient } from '@tanstack/react-query';
import type { MemoUpdateRequest } from '../../api/types';
import type { MemoValues } from '../../utils/validation';

// jsdom can't type into Milkdown; the markdown tests cover the real editor.
vi.mock('../../components/markdown/MarkdownEditor', () => import('../../test/MarkdownEditorStub'));

beforeEach(() => {
  mockApi.session = true;
});

const bob = otherUsers[0];

const renderEditor = (memoUuid: string) =>
  renderWithProviders(<AppRoutes />, { route: `/memos/${memoUuid}/edit` });

/** Renders the editor for `entry` and waits until its form is shown. */
const openEditor = async (entry: MockMemo) => {
  const result = renderEditor(entry.memo.uuid);
  await screen.findByRole('heading', { name: 'Edit memo' });
  return result;
};

const save = (user: ReturnType<typeof renderEditor>['user']) =>
  user.click(screen.getByRole('button', { name: 'Save changes' }));

/** Records the bodies patched to /memos/:memoUuid; the default handler still answers. */
const capturePatch = () => {
  const bodies: MemoUpdateRequest[] = [];
  server.use(
    http.patch(api('/memos/:memoUuid'), async ({ request }) => {
      bodies.push((await request.clone().json()) as MemoUpdateRequest);
      return undefined;
    }),
  );
  return bodies;
};

describe('MemoEditorPage', () => {
  it('shows a spinner, then the memo in a form for its author', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk', tags: ['home'] });
    renderEditor(entry.memo.uuid);

    expect(await screen.findByRole('progressbar', { name: 'Loading memo' })).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Edit memo' });
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk');
    expect(screen.getByText('home')).toBeInTheDocument();
    expect(screen.getByText('You’re the author')).toBeInTheDocument();
    expect(screen.getByText('Your role: ADMIN')).toBeInTheDocument();
  });

  it('saves the changes and returns to the memo with a confirmation', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries', content: 'Milk', tags: ['home'] });
    const { user } = await openEditor(entry);

    await user.clear(screen.getByLabelText('Title'));
    await user.type(screen.getByLabelText('Title'), '  Shopping ');
    await user.type(screen.getByLabelText('Content'), ', eggs');
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'Food{Enter}');
    await save(user);

    expect(await screen.findByText('Saved “Shopping”')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
    expect(await screen.findByRole('heading', { name: 'Shopping' })).toBeInTheDocument();
    expect(await findMarkdown()).toHaveTextContent('Milk, eggs');
    expect(bodies).toEqual([
      { title: 'Shopping', content: 'Milk, eggs', tags: ['home', 'food'], expectedVersion: 1 },
    ]);
    expect(entry.memo).toMatchObject({ title: 'Shopping', tags: ['food', 'home'] });
  });

  it.each(['MOD', 'ADMIN'] as const)(
    'lets a %s edit someone else’s memo, naming its author',
    async (role) => {
      const entry = seedMemo({ title: 'Plan', content: 'Steps', role, ...authoredBy(bob) });
      const { user } = await openEditor(entry);

      expect(screen.getByText('By Bob Builder (@bob)')).toBeInTheDocument();
      await user.type(screen.getByLabelText('Content'), ' and more');
      await save(user);

      expect(await screen.findByText('Saved “Plan”')).toBeInTheDocument();
      expect(entry.memo).toMatchObject({ content: 'Steps and more', ...authoredBy(bob) });
    },
  );

  it('sends a USER of someone else’s memo to the memo instead', async () => {
    const entry = seedMemo({ title: 'Plan', content: 'Steps', role: 'USER', ...authoredBy(bob) });
    renderEditor(entry.memo.uuid);

    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
    expect(screen.queryByRole('heading', { name: 'Edit memo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('lets the author edit even with the USER role on the memo', async () => {
    const entry = seedMemo({ title: 'Mine', role: 'USER' });

    await openEditor(entry);

    expect(screen.getByLabelText('Title')).toHaveValue('Mine');
  });

  it('checks the fields before sending anything', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.clear(screen.getByLabelText('Title'));
    await save(user);

    expect(screen.getByText(/title that is at least 3/)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('shows field errors from the API', async () => {
    server.use(
      http.patch(api('/memos/:memoUuid'), () =>
        HttpResponse.json(
          { message: 'Validation failed', details: { 'body.content': { message: 'Too long' } } },
          { status: 422 },
        ),
      ),
    );
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await save(user);

    expect(await screen.findByText('Too long')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
  });

  it('shows why the API refused to save, e.g. a 403', async () => {
    server.use(
      http.patch(api('/memos/:memoUuid'), () =>
        HttpResponse.json({ message: 'You may not edit this' }, { status: 403 }),
      ),
    );
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('You may not edit this');
  });

  it('says so when the memo does not exist or is not shared with the user', async () => {
    renderEditor('00000000-0000-4000-8000-999999999999');

    expect(
      await screen.findByText('This memo doesn’t exist, or you don’t have access to it.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('shows other load errors with a retry button', async () => {
    let fail = true;
    server.use(
      http.get(api('/memos/:memoUuid'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    const entry = seedMemo({ title: 'Back again' });
    const { user } = renderEditor(entry.memo.uuid);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the memo. Something went wrong on the server.',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
  });

  it('goes back to the memo on Cancel without saving', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
  });

  it('asks before discarding changes on Cancel, and keeps them on Keep editing', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' changed');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries changed');
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );

    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
    expect(bodies).toEqual([]);
    expect(entry.memo.title).toBe('Groceries');
  });

  it('lets the author delete the memo after confirming, then returns to the list', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Delete “Groceries”?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/memos$/);
    expect(await screen.findByText('No memos yet')).toBeInTheDocument();
    expect(mockApi.memos).toEqual([]);
  });

  it('lets an ADMIN delete someone else’s memo', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'ADMIN', ...authoredBy(bob) });
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Plan”')).toBeInTheDocument();
  });

  it('offers a MOD no Delete on someone else’s memo', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'MOD', ...authoredBy(bob) });
    await openEditor(entry);

    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('stays on the memo when deleting is cancelled', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(mockApi.memos).toHaveLength(1);
  });

  it('shows who the memo is shared with below it', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'MOD', ...authoredBy(bob) });
    renderEditor(entry.memo.uuid);

    const section = await screen.findByRole('region', { name: 'Shared with' });
    const list = await within(section).findByRole('list', { name: 'Assignees' });
    expect(within(list).getByText('Bob Builder (@bob)')).toBeInTheDocument();
    expect(await within(list).findByText('Alice Liddell (@alice)')).toBeInTheDocument();
  });

  it('returns to the list after leaving the memo', async () => {
    const entry = seedMemo({ title: 'Plan', role: 'MOD', ...authoredBy(bob) });
    const { user } = renderEditor(entry.memo.uuid);

    await user.click(await screen.findByRole('button', { name: 'Leave' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText('You left “Plan”')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/memos$/);
    expect(await screen.findByText('No memos yet')).toBeInTheDocument();
  });

  it('asks before leaving with changes by the Back to memo link or the top bar', async () => {
    const entry = seedMemo({ title: 'Groceries', tags: ['home'] });
    const { user } = await openEditor(entry);

    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'food{Enter}');
    await user.click(screen.getByRole('link', { name: 'Back to memo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('link', { name: 'Memos' }));

    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
  });

  it('does not ask once the changes are undone', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), 'x ');
    await user.type(screen.getByLabelText('Title'), '{Backspace}{Backspace}');
    await user.click(screen.getByRole('link', { name: 'Back to memo' }));

    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not ask when deleting a memo with unsaved changes', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' changed');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Groceries”')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/memos$/);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before logging out with unsaved changes', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' changed');
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries changed');
    expect(mockApi.session).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Discard and log out',
      }),
    );

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    expect(mockApi.session).toBe(false);
    expect(entry.memo.title).toBe('Groceries');
  });

  it('logs out at once without unsaved changes, also after discarding them', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' changed');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );
    await screen.findByRole('heading', { name: 'Groceries' });
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(mockApi.session).toBe(false);
  });

  it('keeps the changes when saving fails without a connection', async () => {
    server.use(http.patch(api('/memos/:memoUuid'), () => HttpResponse.error()));
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' and more');
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot reach the server. Check your connection and try again.',
    );
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries and more');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
  });

  it('keeps asking after a failed save', async () => {
    server.use(http.patch(api('/memos/:memoUuid'), () => HttpResponse.error()));
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), ' changed');
    await save(user);
    await screen.findByRole('alert');
    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    expect(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
  });

  it('links back to the memo', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('link', { name: 'Back to memo' }));

    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
  });
});

describe('MemoEditorPage when the session expires', () => {
  type User = ReturnType<typeof renderEditor>['user'];

  const RESTORED = /^Restored changes you hadn’t saved/;

  const logBackIn = async (user: User) => {
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Log in' }));
  };

  const keepDraft = (entry: MockMemo, title: string, base = entry.memo) =>
    saveMemoDraft(mockApi.user.uuid, entry.memo.uuid, {
      values: { title, content: entry.memo.content, tags: entry.memo.tags },
      base: { title: base.title, content: base.content, tags: base.tags },
      savedAt: '2026-12-03T10:00:00.000Z',
    });

  it('keeps the changes when saving finds the session over, and restores them after logging in', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user } = await openEditor(entry);
    server.use(
      http.patch(api('/memos/:memoUuid'), () => HttpResponse.json({}, { status: 401 }), {
        once: true,
      }),
    );
    mockApi.session = false;

    await user.type(screen.getByLabelText('Title'), ' and more');
    await user.type(screen.getByLabelText('Content'), ', eggs');
    await save(user);
    await logBackIn(user);

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
    expect(screen.getByRole('alert')).toHaveTextContent(RESTORED);
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries and more');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk, eggs');
    // Still kept until the changes are saved, in case of a reload before that.
    expect(readMemoDraft(mockApi.user.uuid, entry.memo.uuid)?.values.title).toBe(
      'Groceries and more',
    );

    await save(user);

    expect(await screen.findByText('Saved “Groceries and more”')).toBeInTheDocument();
    expect(bodies.at(-1)).toEqual({
      title: 'Groceries and more',
      content: 'Milk, eggs',
      tags: [],
      expectedVersion: 1,
    });
    expect(readMemoDraft(mockApi.user.uuid, entry.memo.uuid)).toBeNull();
  });

  it('keeps nothing when the form had no changes', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    act(() => expireSession());
    await logBackIn(user);

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('lets the user discard restored changes', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    keepDraft(entry, 'Groceries changed');
    const { user } = await openEditor(entry);
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries changed');

    await user.click(screen.getByRole('button', { name: 'Discard them' }));

    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before leaving with restored changes, which are then gone', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    keepDraft(entry, 'Groceries changed');
    const { user } = await openEditor(entry);

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );
    await screen.findByRole('heading', { name: 'Groceries' });

    expect(readMemoDraft(mockApi.user.uuid, entry.memo.uuid)).toBeNull();
  });

  it('warns when the memo has changed since the changes were kept', async () => {
    const entry = seedMemo({ title: 'Groceries v2' });
    keepDraft(entry, 'Groceries mine', { ...entry.memo, title: 'Groceries' });

    await openEditor(entry);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The memo has been changed since; saving replaces those changes.',
    );
    expect(screen.getByLabelText('Title')).toHaveValue('Groceries mine');
  });

  it('does not restore another user’s changes', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    saveMemoDraft(bob.uuid, entry.memo.uuid, {
      values: { title: 'Bob’s', content: '', tags: [] },
      base: { title: 'Groceries', content: '', tags: [] },
      savedAt: '2026-12-03T10:00:00.000Z',
    });

    await openEditor(entry);

    expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('MemoEditorPage drafts', () => {
  const draftOf = (entry: MockMemo) => readMemoDraft(mockApi.user.uuid, entry.memo.uuid);

  it('keeps the changes as a draft while typing, and drops it once they are undone', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk', tags: ['home'] });
    const { user } = await openEditor(entry);
    expect(draftOf(entry)).toBeNull();

    await user.type(screen.getByLabelText('Title'), '!');

    const draft = draftOf(entry);
    expect(draft?.values).toEqual({ title: 'Groceries!', content: 'Milk', tags: ['home'] });
    expect(draft?.base).toEqual({ title: 'Groceries', content: 'Milk', tags: ['home'] });
    expect(Number.isNaN(Date.parse(draft?.savedAt ?? ''))).toBe(false);

    await user.type(screen.getByLabelText('Title'), '{Backspace}');

    expect(draftOf(entry)).toBeNull();
  });

  it('offers the changes again after a reload', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user, unmount } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    // A reload never unmounts, so what is in storage at that moment is what survives.
    const draft = draftOf(entry)!;
    unmount();
    saveMemoDraft(mockApi.user.uuid, entry.memo.uuid, draft);

    await openEditor(entry);

    expect(screen.getByRole('alert')).toHaveTextContent(/^Restored changes you hadn’t saved/);
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
  });

  it('removes the draft when leaving the form within the app', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Title'), '!');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );
    await screen.findByRole('heading', { name: 'Groceries' });

    expect(draftOf(entry)).toBeNull();
  });

  it('removes the draft when the memo is deleted', async () => {
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Title'), '!');

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await screen.findByText('Deleted “Groceries”');

    expect(draftOf(entry)).toBeNull();
  });

  it('keeps the memo the changes were made to, even after it is refetched changed', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user, queryClient } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');

    entry.memo.title = 'Groceries v2';
    await act(() => queryClient.refetchQueries({ queryKey: memoKey(entry.memo.uuid) }));
    expect(queryClient.getQueryData<MockMemo>(memoKey(entry.memo.uuid))?.memo.title).toBe(
      'Groceries v2',
    );
    await user.type(screen.getByLabelText('Content'), '!');

    expect(draftOf(entry)?.base.title).toBe('Groceries');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs!');
  });

  it('keeps working when storage is unavailable', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const entry = seedMemo({ title: 'Groceries' });
    const { user } = await openEditor(entry);

    await user.type(screen.getByLabelText('Title'), '!');

    expect(screen.getByLabelText('Title')).toHaveValue('Groceries!');
    expect(draftOf(entry)).toBeNull();
    setItem.mockRestore();
  });
});

describe('MemoEditorPage when the memo changed elsewhere', () => {
  const CHANGED = /^This memo was changed elsewhere since you started editing it/;
  const conflictAlert = () => screen.findByText(CHANGED);
  const draftOf = (entry: MockMemo) => readMemoDraft(mockApi.user.uuid, entry.memo.uuid);

  /** Someone else's edit, as the API would have saved it. */
  const changeElsewhere = (entry: MockMemo, content: string) => {
    entry.memo = { ...entry.memo, content, version: entry.memo.version + 1 };
  };

  it('keeps the changes when the save is refused, and saves them over the other version', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    changeElsewhere(entry, 'Bread');

    await save(user);

    expect(await conflictAlert()).toBeInTheDocument();
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    expect(draftOf(entry)?.values.content).toBe('Milk and eggs');
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
    const saveAnyway = screen.getByRole('button', { name: 'Save mine anyway' });
    await waitFor(() => expect(saveAnyway).toBeEnabled());

    await user.click(saveAnyway);

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
    expect(bodies.map((body) => body.expectedVersion)).toEqual([1, 2]);
    expect(entry.memo).toMatchObject({ content: 'Milk and eggs', version: 3 });
    expect(draftOf(entry)).toBeNull();
  });

  it('loads the other version instead, dropping the changes', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    changeElsewhere(entry, 'Bread');
    await save(user);
    await conflictAlert();
    const load = screen.getByRole('button', { name: 'Load their version' });
    await waitFor(() => expect(load).toBeEnabled());

    await user.click(load);

    expect(screen.getByLabelText('Content')).toHaveValue('Bread');
    expect(screen.queryByText(CHANGED)).not.toBeInTheDocument();
    expect(draftOf(entry)).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
  });

  it('says so before saving when a refetch brings a newer version', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user, queryClient } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    changeElsewhere(entry, 'Bread');

    await act(() => queryClient.refetchQueries({ queryKey: memoKey(entry.memo.uuid) }));

    expect(await conflictAlert()).toBeInTheDocument();
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    expect(screen.getByRole('button', { name: 'Save mine anyway' })).toBeEnabled();
  });

  it('keeps the version the changes were made to in the draft, and warns when it is old', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const first = await openEditor(entry);
    await first.user.type(screen.getByLabelText('Content'), ' and eggs');
    const draft = draftOf(entry)!;
    expect(draft.baseVersion).toBe(1);
    first.unmount();
    saveMemoDraft(mockApi.user.uuid, entry.memo.uuid, draft);
    changeElsewhere(entry, 'Bread');

    await openEditor(entry);

    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    expect(await conflictAlert()).toBeInTheDocument();
  });

  it('saves a draft kept before memos had versions without a version', async () => {
    const bodies = capturePatch();
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    saveMemoDraft(mockApi.user.uuid, entry.memo.uuid, {
      values: { title: 'Groceries', content: 'Milk and eggs', tags: [] },
      base: { title: 'Groceries', content: 'Milk', tags: [] },
      savedAt: '2026-12-03T10:00:00.000Z',
    });
    const { user } = await openEditor(entry);

    await save(user);

    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
    expect(bodies[0]).not.toHaveProperty('expectedVersion');
  });
});

describe('MemoEditorPage when refreshing the memo fails', () => {
  const draftOf = (entry: MockMemo) => readMemoDraft(mockApi.user.uuid, entry.memo.uuid);

  /** Opens the editor, changes the content, then refetches the memo, which `answer` fails. */
  const editThenRefetchFailing = async (entry: MockMemo, answer: () => Response) => {
    const result = await openEditor(entry);
    await result.user.type(screen.getByLabelText('Content'), ' and eggs');
    let failing = true;
    server.use(http.get(api('/memos/:memoUuid'), () => (failing ? answer() : undefined)));
    await act(() => result.queryClient.refetchQueries({ queryKey: memoKey(entry.memo.uuid) }));
    return { ...result, recover: () => (failing = false) };
  };

  it('keeps the form and its changes, and refreshes again on Retry', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user, recover } = await editThenRefetchFailing(entry, () =>
      HttpResponse.json({ message: 'Down for a moment' }, { status: 500 }),
    );

    const alert = await screen.findByText(/^Could not refresh the memo/);
    expect(alert).toHaveTextContent('Something went wrong on the server.');
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    expect(draftOf(entry)?.values.content).toBe('Milk and eggs');

    recover();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() =>
      expect(screen.queryByText(/^Could not refresh the memo/)).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    await save(user);
    expect(await screen.findByText('Saved “Groceries”')).toBeInTheDocument();
  });

  it('keeps the changes on screen when the memo is gone, saying they can’t be saved', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    await editThenRefetchFailing(entry, () =>
      HttpResponse.json(
        { message: 'Memo not found or you do not have access to it' },
        { status: 403 },
      ),
    );

    expect(await screen.findByText(/^This memo no longer exists/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Content')).toHaveValue('Milk and eggs');
    expect(draftOf(entry)?.values.content).toBe('Milk and eggs');
  });
});

describe('MemoEditorPage when the changes can’t be saved to the memo', () => {
  const LOCKED = /^Your changes can’t be saved to this memo any more/;
  const draftOf = (entry: MockMemo) => readMemoDraft(mockApi.user.uuid, entry.memo.uuid);
  const saveAsNewButton = () => screen.getByRole('button', { name: 'Save as a new memo' });

  /** Records the bodies posted to /memos/create; the default handler still answers. */
  const captureCreate = () => {
    const bodies: MemoValues[] = [];
    server.use(
      http.post(api('/memos/create'), async ({ request }) => {
        bodies.push((await request.clone().json()) as MemoValues);
        return undefined;
      }),
    );
    return bodies;
  };

  /** Bob's memo, which the signed-in user may edit as a MOD until `entry.role` changes. */
  const bobsMemo = () =>
    seedMemo({ title: 'Plan', content: 'Steps', role: 'MOD', ...authoredBy(bob) });

  const refetch = (queryClient: QueryClient, entry: MockMemo) =>
    act(() => queryClient.refetchQueries({ queryKey: memoKey(entry.memo.uuid) }));

  it('keeps the changes when the role no longer allows editing, and saves them as a new memo', async () => {
    const bodies = captureCreate();
    const entry = bobsMemo();
    const { user, queryClient } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and more');
    entry.role = 'USER';

    await refetch(queryClient, entry);

    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByLabelText('Content')).toHaveValue('Steps and more');
    expect(draftOf(entry)?.values.content).toBe('Steps and more');

    await user.click(saveAsNewButton());

    expect(
      await screen.findByText('Saved your changes as a new memo, “Plan (copy)”'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ title: 'Plan (copy)', content: 'Steps and more', tags: [] }]);
    const created = mockApi.memos.at(-1)!.memo;
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${created.uuid}`);
    expect(created).toMatchObject({ content: 'Steps and more', authorUuid: mockApi.user.uuid });
    expect(entry.memo.content).toBe('Steps');
    expect(draftOf(entry)).toBeNull();
  });

  it('finds out from a refused save that the role was lowered', async () => {
    const entry = bobsMemo();
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and more');
    entry.role = 'USER';

    await save(user);

    expect(
      await screen.findByText("Only the memo's author, ADMINs and MODs can edit it"),
    ).toBeInTheDocument();
    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(screen.getByLabelText('Content')).toHaveValue('Steps and more');
  });

  it('still sends someone without changes to the memo when the role is lowered', async () => {
    const entry = bobsMemo();
    const { queryClient } = await openEditor(entry);
    entry.role = 'USER';

    await refetch(queryClient, entry);

    expect(await screen.findByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
  });

  it('shows a draft kept for a memo the user may no longer edit, which they can discard', async () => {
    const entry = seedMemo({ title: 'Plan', content: 'Steps', role: 'USER', ...authoredBy(bob) });
    saveMemoDraft(mockApi.user.uuid, entry.memo.uuid, {
      values: { title: 'Plan', content: 'Steps and more', tags: [] },
      base: { title: 'Plan', content: 'Steps', tags: [] },
      baseVersion: 1,
      savedAt: '2026-12-04T10:00:00.000Z',
    });
    const { user } = await openEditor(entry);

    expect(screen.getByText(LOCKED)).toBeInTheDocument();
    expect(screen.getByLabelText('Content')).toHaveValue('Steps and more');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }),
    );

    expect(await screen.findByRole('heading', { name: 'Plan', level: 1 })).toBeInTheDocument();
    expect(draftOf(entry)).toBeNull();
  });

  it('offers to save the changes as a new memo when the memo is gone', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user, queryClient } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    mockApi.memos = mockApi.memos.filter((other) => other !== entry);

    await refetch(queryClient, entry);
    await screen.findByText(LOCKED);
    await user.click(saveAsNewButton());

    expect(
      await screen.findByText('Saved your changes as a new memo, “Groceries (copy)”'),
    ).toBeInTheDocument();
    expect(mockApi.memos.map((other) => other.memo.content)).toEqual(['Milk and eggs']);
  });

  it('keeps both versions when the memo changed meanwhile and the changes are saved as new', async () => {
    const entry = seedMemo({ title: 'Groceries', content: 'Milk' });
    const { user } = await openEditor(entry);
    await user.type(screen.getByLabelText('Content'), ' and eggs');
    entry.memo = { ...entry.memo, content: 'Bread', version: 2 };
    await save(user);
    await screen.findByText(/^This memo was changed elsewhere/);

    await user.click(saveAsNewButton());

    expect(
      await screen.findByText('Saved your changes as a new memo, “Groceries (copy)”'),
    ).toBeInTheDocument();
    expect(mockApi.memos.map((other) => other.memo.content)).toEqual(['Bread', 'Milk and eggs']);
    expect(draftOf(entry)).toBeNull();
  });

  it('checks the fields before saving as a new memo', async () => {
    const bodies = captureCreate();
    const entry = bobsMemo();
    const { user, queryClient } = await openEditor(entry);
    await user.clear(screen.getByLabelText('Title'));
    await user.type(screen.getByLabelText('Title'), 'ab');
    entry.role = 'USER';
    await refetch(queryClient, entry);
    await screen.findByText(LOCKED);

    await user.click(saveAsNewButton());

    expect(
      await screen.findByText('Please provide a title that is at least 3 characters long'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });
});
