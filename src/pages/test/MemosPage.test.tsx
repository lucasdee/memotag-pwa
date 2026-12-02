import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, authoredBy, mockApi, otherUsers, seedMemo } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { findMarkdown } from '../../test/markdown';

beforeEach(() => {
  mockApi.session = true;
});

const renderMemos = (route: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<AppRoutes />, { route: '/memos', ...route });

const card = (title: string) => screen.getByRole('article', { name: title });

/** Waits until no dialog is open (MUI animates closing). */
const waitForNoDialog = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

describe('MemosPage', () => {
  it('shows a spinner, then the memos newest first', async () => {
    seedMemo({ title: 'Older', createdAt: '2026-01-01T00:00:00.000Z' });
    seedMemo({ title: 'Newer', createdAt: '2026-05-01T00:00:00.000Z' });
    renderMemos();

    expect(await screen.findByRole('progressbar', { name: 'Loading memos' })).toBeInTheDocument();
    await screen.findByRole('article', { name: 'Newer' });
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual(
      mockApi.memos.map((m) => `memo-title-${m.memo.uuid}`).reverse(),
    );
  });

  it('offers creating a memo when there are none', async () => {
    const { user } = renderMemos();

    expect(await screen.findByText('No memos yet')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Create your first memo' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/memos/new');
  });

  it('links to the new memo page', async () => {
    const { user } = renderMemos();
    await screen.findByText('No memos yet');

    await user.click(screen.getByRole('link', { name: 'New memo' }));

    expect(await screen.findByRole('heading', { name: 'New memo' })).toBeInTheDocument();
  });

  it('shows an error with a retry button when loading fails', async () => {
    let fail = true;
    server.use(
      http.get(api('/memos'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    seedMemo({ title: 'Back again' });
    const { user } = renderMemos();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your memos. Something went wrong on the server.',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('article', { name: 'Back again' })).toBeInTheDocument();
  });

  it('marks the user’s own memos and names the author of the others', async () => {
    seedMemo({ title: 'Mine' });
    seedMemo({ title: 'From Bob', role: 'MOD', ...authoredBy(otherUsers[0]) });
    renderMemos();
    await screen.findByRole('article', { name: 'Mine' });

    expect(within(card('Mine')).getByText('You’re the author')).toBeInTheDocument();
    expect(within(card('From Bob')).getByText('By Bob Builder (@bob)')).toBeInTheDocument();
    expect(within(card('From Bob')).queryByText('You’re the author')).not.toBeInTheDocument();
  });

  it('only offers the actions each memo’s role and authorship allow', async () => {
    seedMemo({ title: 'Mine', role: 'ADMIN' });
    seedMemo({ title: 'Shared with me', role: 'USER', ...authoredBy(otherUsers[0]) });
    renderMemos();
    await screen.findByRole('article', { name: 'Mine' });

    expect(within(card('Mine')).getByRole('link', { name: 'Edit' })).toBeInTheDocument();
    expect(within(card('Mine')).getByRole('button', { name: 'Assign' })).toBeInTheDocument();
    expect(within(card('Shared with me')).queryByRole('button')).not.toBeInTheDocument();
    expect(
      within(card('Shared with me')).queryByRole('link', { name: 'Edit' }),
    ).not.toBeInTheDocument();
  });

  it('opens a memo from its title, read-only and in full', async () => {
    const entry = seedMemo({
      title: 'Shared with me',
      content: 'All of it',
      role: 'USER',
      ...authoredBy(otherUsers[0]),
    });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Shared with me' });

    await user.click(within(card('Shared with me')).getByRole('link', { name: 'Shared with me' }));

    expect(await screen.findByRole('heading', { name: 'Shared with me' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      new RegExp(`^/memos/${entry.memo.uuid}$`),
    );
    expect(await findMarkdown()).toHaveTextContent('All of it');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('opens the editor from Edit', async () => {
    const entry = seedMemo({ title: 'Mine' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Mine' });

    await user.click(within(card('Mine')).getByRole('link', { name: 'Edit' }));

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
  });

  it('assigns a memo in a dialog and confirms it', async () => {
    const entry = seedMemo({ title: 'Plan' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Plan' });

    await user.click(within(card('Plan')).getByRole('button', { name: 'Assign' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('combobox', { name: 'User' }), 'bob');
    await user.click(await screen.findByRole('option', { name: 'Bob Builder (@bob)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Assigned to Bob Builder (@bob) as USER')).toBeInTheDocument();
    expect(entry.assignees).toHaveLength(1);
    await waitForNoDialog();
  });

  it('closes the assign dialog on Cancel', async () => {
    seedMemo({ title: 'Plan' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Plan' });

    await user.click(within(card('Plan')).getByRole('button', { name: 'Assign' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await waitForNoDialog();
  });

  it('deletes a memo after confirming, and confirms it', async () => {
    seedMemo({ title: 'Old plan' });
    seedMemo({ title: 'Kept' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Old plan' });

    await user.click(within(card('Old plan')).getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted “Old plan”')).toBeInTheDocument();
    await waitForNoDialog();
    expect(screen.queryByRole('article', { name: 'Old plan' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Kept' })).toBeInTheDocument();
    expect(mockApi.memos.map((m) => m.memo.title)).toEqual(['Kept']);
  });

  it('keeps the memo when deleting is cancelled', async () => {
    seedMemo({ title: 'Plan' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Plan' });

    await user.click(within(card('Plan')).getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await waitForNoDialog();
    expect(card('Plan')).toBeInTheDocument();
    expect(mockApi.memos).toHaveLength(1);
  });

  it('opens "New memo" while a message is showing', async () => {
    const { user } = renderMemos({
      route: { pathname: '/memos', state: { notice: 'Created “Plan”' } },
    });
    expect(await screen.findByText('Created “Plan”')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'New memo' }));

    expect(await screen.findByRole('heading', { name: 'New memo' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/memos/new');
  });

  it('keeps a message when the user clicks elsewhere', async () => {
    seedMemo({ title: 'Plan' });
    const { user } = renderMemos({
      route: { pathname: '/memos', state: { notice: 'Created “Plan”' } },
    });
    await screen.findByRole('article', { name: 'Plan' });

    await user.click(screen.getByRole('heading', { name: 'My memos' }));

    expect(screen.getByText('Created “Plan”')).toBeInTheDocument();
  });

  it('shows a message passed in by another page, then forgets it', async () => {
    const { user } = renderMemos({
      route: { pathname: '/memos', state: { notice: 'Created “Plan”' } },
    });

    expect(await screen.findByText('Created “Plan”')).toBeInTheDocument();
    // Escape closes the snackbar (its onClose with reason "escapeKeyDown").
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByText('Created “Plan”')).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent('/memos');
  });

  describe('message timing', () => {
    beforeEach(() => {
      // Real time still advances the fake clock, so requests and user-event work as usual.
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    it('gives a message that replaces a showing one its own full time', async () => {
      seedMemo({ title: 'Plan' });
      const { user } = renderMemos({
        route: { pathname: '/memos', state: { notice: 'Created “Plan”' } },
      });
      await screen.findByRole('article', { name: 'Plan' });
      await advance(3000);

      await user.click(within(card('Plan')).getByRole('button', { name: 'Assign' }));
      const dialog = screen.getByRole('dialog');
      await user.type(within(dialog).getByRole('combobox', { name: 'User' }), 'bob');
      await user.click(await screen.findByRole('option', { name: 'Bob Builder (@bob)' }));
      await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
      const assigned = 'Assigned to Bob Builder (@bob) as USER';
      expect(await screen.findByText(assigned)).toBeInTheDocument();

      // Past the first message's 4 s, but within the new message's own 4 s.
      await advance(2000);
      expect(screen.getByText(assigned)).toBeInTheDocument();

      await advance(2500);
      await waitFor(() => expect(screen.queryByText(assigned)).not.toBeInTheDocument());
    });
  });
});
