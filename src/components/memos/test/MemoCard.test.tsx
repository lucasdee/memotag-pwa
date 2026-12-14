import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import MemoCard from '../MemoCard';
import type { MemoListItem, Role } from '../../../api/types';
import { findMarkdown } from '../../../test/markdown';
import { resizeAll } from '../../../test/domPolyfills';
import { makeMemo } from '../../../test/memos';

const item = (role: Role, tags = ['home', 'work']): MemoListItem => ({
  memoUuid: 'm-1',
  userUuid: 'u-1',
  assignedByUuid: 'u-1',
  assignedAt: '2026-02-01T00:00:00.000Z',
  role,
  memo: makeMemo({ content: 'Milk\nEggs', authorDisplayName: 'Alice', tags }),
});

const renderCard = (memo: MemoListItem, currentUserUuid = 'u-1') => {
  const onAssign = vi.fn();
  const onDelete = vi.fn();
  render(
    <MemoryRouter>
      <MemoCard
        item={memo}
        currentUserUuid={currentUserUuid}
        onAssign={onAssign}
        onDelete={onDelete}
      />
    </MemoryRouter>,
  );
  return {
    onAssign,
    onDelete,
    card: screen.getByRole('article', { name: 'Groceries' }),
  };
};

describe('MemoCard', () => {
  it('shows the memo, its tags and the user’s role on it', async () => {
    const { card } = renderCard(item('USER'), 'u-2');

    expect(within(card).getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(await findMarkdown(card)).toHaveTextContent(/Milk\s+Eggs/);
    expect(within(card).getByText('Your role: USER')).toBeInTheDocument();
    expect(within(card).getByText(/2026/)).toBeInTheDocument();
    const tags = within(card).getByRole('list', { name: 'Tags' });
    expect(
      within(tags)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['home', 'work']);
  });

  it('formats the content from its markdown, as a preview', async () => {
    const memo = item('USER');
    memo.memo.content = '**Milk** and _eggs_';
    const { card } = renderCard(memo);

    const content = await findMarkdown(card);
    expect(content.querySelector('strong')).toHaveTextContent('Milk');
    expect(content.querySelector('em')).toHaveTextContent('eggs');
    expect(card.querySelector('[data-overflowing]')).toBeInTheDocument();
  });

  it('tells the user they wrote the memo, without their role on it', () => {
    const { card } = renderCard(item('ADMIN'));

    expect(within(card).getByText(/^Created /)).toHaveTextContent(/ by You$/);
    expect(within(card).queryByText(/^Your role/)).not.toBeInTheDocument();
  });

  it('names the author of someone else’s memo', () => {
    const { card } = renderCard(item('USER'), 'u-2');

    expect(within(card).getByText(/^Created /)).toHaveTextContent(/ by Alice \(@alice\)$/);
  });

  it('leaves out who last edited the memo, which its page shows', () => {
    const memo = item('USER');
    Object.assign(memo.memo, { updatedByUuid: 'u-2', updatedByUsername: 'bob' });
    const { card } = renderCard(memo);

    expect(within(card).queryByText(/^Modified /)).not.toBeInTheDocument();
  });

  it('shows no tag list for a memo without tags', () => {
    const { card } = renderCard(item('USER', []));

    expect(within(card).queryByRole('list', { name: 'Tags' })).not.toBeInTheDocument();
  });

  it('links to the whole memo with Read more only when the content is cut off', async () => {
    const { card } = renderCard(item('USER'), 'u-2');
    await findMarkdown(card);
    const readMore = () => within(card).queryByRole('link', { name: 'Read more: Groceries' });
    expect(readMore()).not.toBeInTheDocument();

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(192);
    act(resizeAll);
    expect(readMore()).toHaveAttribute('href', '/memos/m-1');
    expect(readMore()).toHaveTextContent('Read more');

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(24);
    act(resizeAll);
    expect(readMore()).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('links the title to the memo', () => {
    const { card } = renderCard(item('USER'), 'u-2');

    expect(within(card).getByRole('link', { name: 'Groceries' })).toHaveAttribute(
      'href',
      '/memos/m-1',
    );
  });

  it.each<[Role, boolean, boolean, boolean, boolean]>([
    ['ADMIN', false, true, true, true],
    ['MOD', false, true, true, false],
    ['USER', false, false, false, false],
    ['USER', true, true, false, true],
    ['MOD', true, true, true, true],
  ])(
    'a memo %s (author: %s) sees Edit: %s, Assign: %s, Delete: %s',
    (role, author, edit, assign, remove) => {
      const { card } = renderCard(item(role), author ? 'u-1' : 'u-2');

      expect(!!within(card).queryByRole('link', { name: 'Edit' })).toBe(edit);
      expect(!!within(card).queryByRole('button', { name: 'Assign' })).toBe(assign);
      expect(!!within(card).queryByRole('button', { name: 'Delete' })).toBe(remove);
    },
  );

  it('has no separate tags action, as tags are edited in the memo editor', () => {
    const { card } = renderCard(item('ADMIN'));

    expect(within(card).queryByRole('button', { name: 'Edit tags' })).not.toBeInTheDocument();
  });

  it('links Edit to the memo', () => {
    const { card } = renderCard(item('MOD'), 'u-2');

    expect(within(card).getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/memos/m-1/edit',
    );
  });

  it('calls back with the memo from its actions', async () => {
    const user = userEvent.setup();
    const memo = item('ADMIN');
    const { card, onAssign, onDelete } = renderCard(memo);

    await user.click(within(card).getByRole('button', { name: 'Assign' }));
    await user.click(within(card).getByRole('button', { name: 'Delete' }));

    expect(onAssign).toHaveBeenCalledWith(memo);
    expect(onDelete).toHaveBeenCalledWith(memo);
  });

  it('offers a copy of any memo, also to a USER, who has no other actions', () => {
    const { card } = renderCard(item('USER'), 'u-2');

    expect(within(card).getByRole('link', { name: 'Make a copy' })).toHaveAttribute(
      'href',
      '/memos/new',
    );
    expect(within(card).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
  });
});
