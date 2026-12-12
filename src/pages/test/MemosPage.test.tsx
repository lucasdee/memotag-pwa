import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, authoredBy, mockApi, otherUsers, seedMemo } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';
import { findMarkdown } from '../../test/markdown';
import { scrollIntoViewAll } from '../../test/domPolyfills';

beforeEach(() => {
  mockApi.session = true;
});

const renderMemos = (route: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<AppRoutes />, { route: '/memos', ...route });

const card = (title: string) => screen.getByRole('article', { name: title });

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
    expect(screen.queryByRole('button', { name: /^Search/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Create your first memo' }));

    expect(currentLocation()).toHaveTextContent('/memos/new');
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

  describe('pages', () => {
    /** Seeds 25 memos created a day apart, titled Memo 01 … Memo 25 from the oldest. */
    const seedMemos = () => {
      for (let day = 1; day <= 25; day++) {
        seedMemo({
          title: `Memo ${String(day).padStart(2, '0')}`,
          createdAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
        });
      }
    };

    it('shows the newest 20, and loads the rest with Load more', async () => {
      seedMemos();
      const { user } = renderMemos();
      await screen.findByRole('article', { name: 'Memo 25' });
      expect(screen.getAllByRole('article')).toHaveLength(20);
      expect(screen.queryByRole('article', { name: 'Memo 05' })).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('article', { name: 'Memo 01' })).toBeInTheDocument();
      expect(screen.getAllByRole('article')).toHaveLength(25);
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('loads the next page when Load more scrolls into view', async () => {
      seedMemos();
      renderMemos();
      await screen.findByRole('button', { name: 'Load more' });

      act(() => scrollIntoViewAll());

      expect(await screen.findByRole('article', { name: 'Memo 01' })).toBeInTheDocument();
    });

    it('keeps the memos shown when the next page fails, and offers to retry', async () => {
      seedMemos();
      // Fails only the requests for a next page, which carry a cursor.
      let fail = true;
      server.use(
        http.get(api('/memos'), ({ request }) =>
          fail && new URL(request.url).searchParams.has('cursor')
            ? HttpResponse.json({ message: 'Down' }, { status: 503 })
            : undefined,
        ),
      );
      const { user } = renderMemos();

      await user.click(await screen.findByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not load more memos. Something went wrong on the server.',
      );
      expect(screen.getAllByRole('article')).toHaveLength(20);
      expect(screen.queryByText(/Could not load your memos/)).not.toBeInTheDocument();
      fail = false;
      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByRole('article', { name: 'Memo 01' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('search', () => {
    /** The titles of the memos listed, in order. */
    const listed = () =>
      screen
        .getAllByRole('article')
        .map((article) => within(article).getByRole('heading').textContent);

    const tagsButton = () => screen.getByRole('button', { name: /^Filter by tags/ });
    const titleField = () => screen.getByRole('combobox', { name: 'Search titles' });
    const tagsField = () => screen.getByRole('combobox', { name: 'Tags' });

    /** Seeds three memos with tags, Report the newest. */
    const seedTagged = () => {
      seedMemo({ title: 'Weekly plan', tags: ['home', 'work'], createdAt: '2026-01-01T00:00:00Z' });
      seedMemo({ title: 'Garden plan', tags: ['home'], createdAt: '2026-01-02T00:00:00Z' });
      seedMemo({ title: 'Report', tags: ['work'], createdAt: '2026-01-03T00:00:00Z' });
    };

    it('shows the title field with the tags collapsed, and searches titles once typing pauses', async () => {
      seedTagged();
      const { user } = renderMemos();
      await screen.findByRole('article', { name: 'Report' });
      expect(tagsButton()).toHaveAttribute('aria-expanded', 'false');

      await user.type(titleField(), 'PLAN');

      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));
      expect(currentLocation()).toHaveTextContent('/memos?q=PLAN');
    });

    it('searches titles only from two characters on', async () => {
      seedTagged();
      const searched: string[] = [];
      server.use(
        http.get(api('/memos'), ({ request }) => {
          const q = new URL(request.url).searchParams.get('q');
          if (q !== null) searched.push(q);
          return undefined;
        }),
      );
      const { user } = renderMemos();
      await screen.findByRole('article', { name: 'Report' });

      // Spaces don't count.
      await user.type(titleField(), ' p');
      // Longer than the pause that would send it.
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));

      expect(searched).toEqual([]);
      expect(listed()).toEqual(['Report', 'Garden plan', 'Weekly plan']);

      await user.type(titleField(), 'l');

      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));
      expect(searched).toEqual(['pl']);
    });

    it('suggests the titles found, and searches for the one picked', async () => {
      seedTagged();
      const { user } = renderMemos();
      await screen.findByRole('article', { name: 'Report' });

      await user.type(titleField(), 'plan');

      expect(await screen.findByRole('option', { name: 'Garden plan' })).toBeInTheDocument();
      expect(screen.getAllByRole('option')).toHaveLength(2);
      await user.click(screen.getByRole('option', { name: 'Weekly plan' }));

      expect(titleField()).toHaveValue('Weekly plan');
      await waitFor(() => expect(listed()).toEqual(['Weekly plan']));
    });

    it('suggests the user’s tags with their counts, and filters by the tags picked', async () => {
      seedTagged();
      const { user } = renderMemos();
      await screen.findByRole('article', { name: 'Report' });
      await user.click(tagsButton());

      await user.click(tagsField());
      expect(await screen.findByRole('option', { name: 'home 2 memos' })).toBeInTheDocument();
      await user.click(screen.getByRole('option', { name: 'work 2 memos' }));

      await waitFor(() => expect(listed()).toEqual(['Report', 'Weekly plan']));
      expect(currentLocation()).toHaveTextContent('/memos?tag=work');
    });

    it('needs all the tags, or any of them', async () => {
      seedTagged();
      const { user } = renderMemos({ route: '/memos?tag=home' });
      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));
      expect(screen.getByRole('radio', { name: 'any of these tags' })).toBeDisabled();

      await user.click(tagsField());
      await user.click(await screen.findByRole('option', { name: 'work 2 memos' }));
      await waitFor(() => expect(listed()).toEqual(['Weekly plan']));
      await user.click(screen.getByRole('radio', { name: 'any of these tags' }));

      await waitFor(() => expect(listed()).toEqual(['Report', 'Garden plan', 'Weekly plan']));
      expect(currentLocation()).toHaveTextContent('/memos?tag=home&tag=work&match=any');
    });

    it('opens with the search in the address', async () => {
      seedTagged();
      renderMemos({ route: '/memos?q=plan&tag=home&tag=work&match=any' });

      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));
      expect(tagsButton()).toHaveAttribute('aria-expanded', 'true');
      expect(titleField()).toHaveValue('plan');
      const search = screen.getByRole('region', { name: /^Filter by tags/ });
      expect(within(search).getByText('home')).toBeInTheDocument();
      expect(within(search).getByText('work')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'any of these tags' })).toBeChecked();
    });

    it('keeps the tags collapsed for a title search', async () => {
      seedTagged();
      renderMemos({ route: '/memos?q=plan' });
      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));

      expect(tagsButton()).toHaveAttribute('aria-expanded', 'false');
      expect(tagsButton()).toHaveAccessibleName('Filter by tags');
    });

    it('says the tags filter, also when collapsed', async () => {
      seedTagged();
      const { user } = renderMemos({ route: '/memos?tag=home' });
      await waitFor(() => expect(listed()).toEqual(['Garden plan', 'Weekly plan']));

      await user.click(tagsButton());

      expect(tagsButton()).toHaveAttribute('aria-expanded', 'false');
      expect(tagsButton()).toHaveAccessibleName('Filter by tags Filtered');
    });

    it('says when nothing matches, and Clear search lists every memo again', async () => {
      seedTagged();
      const { user } = renderMemos({ route: '/memos?q=nothing&tag=home&match=any' });
      expect(await screen.findByText('No memos match your search')).toBeInTheDocument();
      expect(screen.queryByText('No memos yet')).not.toBeInTheDocument();

      // The one in the message; the search has one too.
      await user.click(screen.getAllByRole('button', { name: 'Clear search' }).at(-1)!);

      await waitFor(() => expect(listed()).toEqual(['Report', 'Garden plan', 'Weekly plan']));
      expect(currentLocation()).toHaveTextContent(/^\/memos$/);
      expect(titleField()).toHaveValue('');
      expect(tagsButton()).toHaveAccessibleName('Filter by tags');
      expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
    });

    it('loads more memos of the same search', async () => {
      for (let day = 1; day <= 25; day++) {
        seedMemo({
          title: `Memo ${String(day).padStart(2, '0')}`,
          createdAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
        });
      }
      seedMemo({ title: 'Other', createdAt: '2026-01-10T12:00:00Z' });
      const { user } = renderMemos({ route: '/memos?q=memo' });
      await screen.findByRole('article', { name: 'Memo 25' });

      await user.click(screen.getByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('article', { name: 'Memo 01' })).toBeInTheDocument();
      expect(screen.getAllByRole('article')).toHaveLength(25);
      expect(screen.queryByRole('article', { name: 'Other' })).not.toBeInTheDocument();
    });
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
    expect(currentLocation()).toHaveTextContent(new RegExp(`^/memos/${entry.memo.uuid}$`));
    expect(await findMarkdown()).toHaveTextContent('All of it');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('opens the editor from Edit', async () => {
    const entry = seedMemo({ title: 'Mine' });
    const { user } = renderMemos();
    await screen.findByRole('article', { name: 'Mine' });

    await user.click(within(card('Mine')).getByRole('link', { name: 'Edit' }));

    expect(await screen.findByRole('heading', { name: 'Edit memo' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(`/memos/${entry.memo.uuid}/edit`);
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
    expect(currentLocation()).toHaveTextContent('/memos/new');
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
    expect(currentLocation()).toHaveTextContent('/memos');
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
