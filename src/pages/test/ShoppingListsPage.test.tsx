import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, authoredBy, mockApi, otherUsers, seedItem, seedList } from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';

beforeEach(() => {
  mockApi.session = true;
});

const renderLists = (route = '/shopping-lists') => renderWithProviders(<AppRoutes />, { route });

const card = (title: string) => screen.getByRole('article', { name: title });

/** The titles of the lists shown, in order. */
const listed = () =>
  screen.getAllByRole('article').map((article) => within(article).getByRole('heading').textContent);

describe('ShoppingListsPage', () => {
  it('shows a spinner, then the lists newest first, with who wrote them and their tags', async () => {
    seedList({ title: 'Older', createdAt: '2026-01-01T00:00:00.000Z', tags: ['home'] });
    seedList({
      title: 'Newer',
      createdAt: '2026-05-01T00:00:00.000Z',
      role: 'USER',
      ...authoredBy(otherUsers[0]),
    });
    renderLists();

    expect(
      await screen.findByRole('progressbar', { name: 'Loading shopping lists' }),
    ).toBeInTheDocument();
    await screen.findByRole('article', { name: 'Newer' });
    expect(listed()).toEqual(['Newer', 'Older']);
    expect(within(card('Newer')).getByText(/^Created /)).toHaveTextContent(/Bob Builder \(@bob\)/);
    expect(within(card('Newer')).getByText('Your role: USER')).toBeInTheDocument();
    expect(within(card('Older')).getByText('home')).toBeInTheDocument();
  });

  it('shows how many items are checked, and Completed once all are', async () => {
    seedList({ title: 'Empty' });
    seedList({ title: 'Started', itemCount: 4, checkedCount: 1 });
    seedList({ title: 'Done', itemCount: 2, checkedCount: 2, completed: true });
    renderLists();
    await screen.findByRole('article', { name: 'Done' });

    expect(within(card('Started')).getByText('1 of 4 checked')).toBeInTheDocument();
    expect(within(card('Done')).getByText('Completed')).toBeInTheDocument();
    expect(within(card('Empty')).queryByText(/checked|Completed/)).not.toBeInTheDocument();
  });

  it('shows what a list’s priced items cost, and nothing for a list without prices', async () => {
    seedList({ title: 'Priced', itemCount: 3, totalMinor: 3247 });
    seedList({ title: 'Unpriced', itemCount: 1 });
    renderLists();
    await screen.findByRole('article', { name: 'Unpriced' });

    expect(within(card('Priced')).getByText(/^Total: PLN\s32\.47$/)).toBeInTheDocument();
    expect(within(card('Unpriced')).queryByText(/Total/)).not.toBeInTheDocument();
  });

  it('opens a list from its title', async () => {
    const { list } = seedList({ title: 'Groceries' });
    const { user } = renderLists();

    await user.click(await screen.findByRole('link', { name: 'Groceries' }));

    expect(await screen.findByRole('heading', { name: 'Groceries', level: 1 })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(`/shopping-lists/${list.uuid}`);
  });

  it('offers creating a list when there are none, without a search', async () => {
    const { user } = renderLists();

    expect(await screen.findByText('No shopping lists yet')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Search titles and items' })).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Create your first list' }));

    expect(currentLocation()).toHaveTextContent('/shopping-lists/new');
  });

  it('shows an error with a retry button when loading fails', async () => {
    let fail = true;
    server.use(
      http.get(api('/shopping-lists'), () =>
        fail ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    seedList({ title: 'Back again' });
    const { user } = renderLists();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your shopping lists. Something went wrong on the server.',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('article', { name: 'Back again' })).toBeInTheDocument();
  });

  describe('pages', () => {
    /** Seeds 25 lists created a day apart, titled List 01 … List 25 from the oldest. */
    const seedLists = () => {
      for (let day = 1; day <= 25; day++) {
        seedList({
          title: `List ${String(day).padStart(2, '0')}`,
          createdAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
        });
      }
    };

    it('shows the newest 20, and loads the rest with Load more', async () => {
      seedLists();
      const { user } = renderLists();
      await screen.findByRole('article', { name: 'List 25' });
      expect(screen.getAllByRole('article')).toHaveLength(20);

      await user.click(screen.getByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('article', { name: 'List 01' })).toBeInTheDocument();
      expect(screen.getAllByRole('article')).toHaveLength(25);
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('keeps the lists shown when the next page fails, and offers to retry', async () => {
      seedLists();
      let fail = true;
      server.use(
        http.get(api('/shopping-lists'), ({ request }) =>
          fail && new URL(request.url).searchParams.has('cursor')
            ? HttpResponse.json({ message: 'Down' }, { status: 503 })
            : undefined,
        ),
      );
      const { user } = renderLists();

      await user.click(await screen.findByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not load more lists. Something went wrong on the server.',
      );
      expect(screen.getAllByRole('article')).toHaveLength(20);
      fail = false;
      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByRole('article', { name: 'List 01' })).toBeInTheDocument();
    });
  });

  describe('search', () => {
    const seedTagged = () => {
      seedList({ title: 'Weekly food', tags: ['home', 'shop'], createdAt: '2026-01-01T00:00:00Z' });
      seedList({ title: 'Garden food', tags: ['home'], createdAt: '2026-01-02T00:00:00Z' });
      seedList({ title: 'Office', tags: ['shop'], createdAt: '2026-01-03T00:00:00Z' });
    };

    it('searches the titles once typing pauses, and suggests the titles found', async () => {
      seedTagged();
      const { user } = renderLists();
      await screen.findByRole('article', { name: 'Office' });

      await user.type(screen.getByRole('combobox', { name: 'Search titles and items' }), 'FOOD');

      await waitFor(() => expect(listed()).toEqual(['Garden food', 'Weekly food']));
      expect(currentLocation()).toHaveTextContent('/shopping-lists?q=FOOD');
      expect(await screen.findByRole('option', { name: 'Garden food' })).toBeInTheDocument();
    });

    it('suggests only the titles that contain the search, ignoring case and accents', async () => {
      seedList({ title: 'Café run', createdAt: '2026-01-01T00:00:00Z' });
      const office = seedList({ title: 'Office supplies', createdAt: '2026-01-02T00:00:00Z' });
      // Found by an item's name, so listed but not a title to suggest.
      seedItem(office, { name: 'Decaf beans' });
      const { user } = renderLists();
      await screen.findByRole('article', { name: 'Office supplies' });

      await user.type(screen.getByRole('combobox', { name: 'Search titles and items' }), 'CAF');

      await waitFor(() => expect(listed()).toEqual(['Office supplies', 'Café run']));
      expect(await screen.findByRole('option', { name: 'Café run' })).toBeInTheDocument();
      expect(screen.getAllByRole('option')).toHaveLength(1);
    });

    it('filters by tags, counting the lists that carry each', async () => {
      seedTagged();
      const { user } = renderLists();
      await screen.findByRole('article', { name: 'Office' });
      await user.click(screen.getByRole('button', { name: /^Filter by tags/ }));

      await user.click(screen.getByRole('combobox', { name: 'Tags' }));
      expect(await screen.findByRole('option', { name: 'home 2 lists' })).toBeInTheDocument();
      await user.click(screen.getByRole('option', { name: 'shop 2 lists' }));

      await waitFor(() => expect(listed()).toEqual(['Office', 'Weekly food']));
      expect(currentLocation()).toHaveTextContent('/shopping-lists?tag=shop');
      expect(screen.getByRole('radiogroup', { name: 'Show lists with' })).toBeInTheDocument();
    });

    it('says when nothing matches, and clears the search', async () => {
      seedTagged();
      const { user } = renderLists('/shopping-lists?q=nothing');

      expect(await screen.findByText('No lists match your search')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear search' }));

      await waitFor(() => expect(listed()).toEqual(['Office', 'Garden food', 'Weekly food']));
      expect(currentLocation()).toHaveTextContent(/^\/shopping-lists$/);
    });
  });
});
