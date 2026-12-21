import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { delay, http } from 'msw';
import { AppRoutes } from '../../App';
import i18n from '../../i18n/i18n';
import { server } from '../../test/server';
import { api, errorResponse, mockApi, seedItem, seedList, seedMemo } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';

const renderWelcome = () => {
  mockApi.session = true;
  return renderWithProviders(<AppRoutes />, { route: '/home' });
};

/** The section with this heading, once the overview has loaded. */
const section = (name: string) => screen.findByRole('region', { name });

/** What each row of a section says, in order: its title, then its detail. */
const rows = async (name: string) =>
  within(await section(name))
    .getAllByRole('listitem')
    .map((row) => [...row.querySelectorAll('.MuiListItemText-root > *')].map((e) => e.textContent));

/** Adds a memo last changed on this day of December. */
const memoChangedOn = (day: number) => {
  const { memo } = seedMemo({ title: `Memo of day ${day}` });
  memo.updatedAt = `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`;
  return memo;
};

describe('WelcomePage', () => {
  it('greets the user by display name', async () => {
    renderWelcome();

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Alice Liddell!', level: 1 }),
    ).toBeInTheDocument();
  });

  it('greets a user without a display name by username', async () => {
    mockApi.user = { ...mockApi.user, displayName: null };
    renderWelcome();

    expect(await screen.findByRole('heading', { name: 'Welcome, alice!' })).toBeInTheDocument();
  });

  it('counts every memo and list, and shows the 5 memos changed last, linked', async () => {
    const memos = [3, 6, 1, 5, 2, 4].map(memoChangedOn);
    seedList();
    renderWelcome();

    expect(await screen.findByText('6 memos')).toBeInTheDocument();
    expect(screen.getByText('1 shopping list')).toBeInTheDocument();
    expect(await rows('Recent memos')).toEqual(
      [6, 5, 4, 3, 2].map((day) => [`Memo of day ${day}`, `Last change: December ${day}, 2026`]),
    );
    expect(screen.getByRole('link', { name: /^Memo of day 6/ })).toHaveAttribute(
      'href',
      `/memos/${memos[1].uuid}`,
    );
  });

  it('shows how far along each list is, and links to it', async () => {
    const empty = seedList({ title: 'Empty' });
    const started = seedList({ title: 'Started' });
    seedItem(started, { checked: true });
    seedItem(started);
    const done = seedList({ title: 'Done' });
    seedItem(done, { checked: true });
    renderWelcome();

    // Seeded lists are a day apart, so the last one comes first.
    expect(await rows('Recent shopping lists')).toEqual([
      ['Done', 'Completed'],
      ['Started', '1 of 2 checked'],
      ['Empty'],
    ]);
    expect(screen.getByRole('link', { name: 'Empty' })).toHaveAttribute(
      'href',
      `/shopping-lists/${empty.list.uuid}`,
    );
  });

  it.each([
    ['Create new memo', '/memos/new'],
    ['Create new shopping list', '/shopping-lists/new'],
    ['View all memos', '/memos'],
    ['View all shopping lists', '/shopping-lists'],
  ])('links to %s', async (name, path) => {
    seedMemo();
    seedList();
    renderWelcome();

    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', path);
  });

  it('says so when there is nothing yet, without a link to all of it', async () => {
    renderWelcome();

    expect(within(await section('Recent memos')).getByText('No memos yet')).toBeInTheDocument();
    expect(
      within(await section('Recent shopping lists')).getByText('No shopping lists yet'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 memos')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^View all/ })).not.toBeInTheDocument();
  });

  it('keeps the greeting and the buttons when loading fails, and loads again on Retry', async () => {
    seedMemo({ title: 'Groceries' });
    server.use(
      http.get(
        api('/users/me/overview'),
        () => errorResponse(500, 'INTERNAL_ERROR', 'Internal server error'),
        { once: true },
      ),
    );
    const { user } = renderWelcome();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your memos and shopping lists. Something went wrong on the server.',
    );
    expect(screen.getByRole('heading', { name: 'Welcome, Alice Liddell!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create new memo' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('link', { name: /^Groceries/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a new memo on coming back, though the overview was just loaded', async () => {
    const { user } = renderWelcome();
    await user.click(await screen.findByRole('link', { name: 'Memos' }));
    await screen.findByText('No memos yet');
    seedMemo({ title: 'Groceries' });

    await user.click(screen.getByRole('link', { name: 'Home' }));

    expect(currentLocation()).toHaveTextContent('/home');
    expect(await screen.findByRole('link', { name: /^Groceries/ })).toBeInTheDocument();
    expect(screen.getByText('1 memo')).toBeInTheDocument();
  });

  it('shows a check that was still being saved when the page opened', async () => {
    seedItem(seedList({ title: 'Groceries' }), { name: 'Milk' });
    server.use(
      // Saved by the fake API as usual, only later.
      http.put(api('/shopping-lists/:listUuid/items/:itemUuid/checked'), () => delay(300)),
    );
    const { user } = renderWelcome();
    await user.click(await screen.findByRole('link', { name: /^Groceries/ }));
    await user.click(await screen.findByRole('checkbox', { name: 'Milk' }));

    await user.click(screen.getByRole('link', { name: 'Home' }));

    expect(await rows('Recent shopping lists')).toEqual([['Groceries', '0 of 1 checked']]);
    expect(await screen.findByText('Completed')).toBeInTheDocument();
  });

  it.each([
    ['memo', () => seedMemo({ title: 'Groceries' })],
    ['shopping list', () => seedList({ title: 'Groceries' })],
  ])('no longer shows a %s just deleted, even before it has loaded again', async (_kind, seed) => {
    seed();
    const { user } = renderWelcome();
    await user.click(await screen.findByRole('link', { name: /^Groceries/ }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitForNoDialog();
    server.use(http.get(api('/users/me/overview'), () => delay('infinite')));

    await user.click(screen.getByRole('link', { name: 'Home' }));

    expect(await screen.findByRole('progressbar', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Welcome, Alice Liddell!' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Groceries/ })).not.toBeInTheDocument();
  });

  it.each([
    [1, '1 notatka', '1 lista zakupów'],
    [3, '3 notatki', '3 listy zakupów'],
    [5, '5 notatek', '5 list zakupów'],
  ])('counts %i in Polish', async (count, memos, lists) => {
    await i18n.changeLanguage('pl');
    for (let n = 0; n < count; n++) {
      seedMemo();
      seedList();
    }
    renderWelcome();

    expect(await screen.findByText(memos)).toBeInTheDocument();
    expect(screen.getByText(lists)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Witaj, Alice Liddell!' })).toBeInTheDocument();
  });
});
