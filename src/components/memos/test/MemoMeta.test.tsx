import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import MemoMeta from '../MemoMeta';
import type { Memo, MemoListItem, Role } from '../../../api/types';
import i18n from '../../../i18n/i18n';
import { formatDate } from '../../../utils/format';
import { makeMemo } from '../../../test/memos';

const CREATED = '2026-02-01T12:00:00.000Z';
const EDITED = '2026-03-05T12:00:00.000Z';
const editedByBob: Partial<Memo> = {
  updatedAt: EDITED,
  updatedByUuid: 'u-2',
  updatedByUsername: 'bob',
  updatedByDisplayName: 'Bob Builder',
};

const renderMeta = (memo: Partial<Memo>, currentUserUuid: string, role: Role = 'ADMIN') => {
  const item: MemoListItem = {
    memoUuid: 'm-1',
    userUuid: currentUserUuid,
    assignedByUuid: 'u-1',
    assignedAt: CREATED,
    role,
    memo: makeMemo({ createdAt: CREATED, ...memo }),
  };
  render(<MemoMeta item={item} currentUserUuid={currentUserUuid} showModified />);
};

/** A line of the details, "Created …" or "Modified …", with the chip that ends it. */
const line = (start: string) => screen.getByText(new RegExp(`^${start} `));

describe('MemoMeta', () => {
  it('shows when the user created the memo, and no edit before there was one', () => {
    renderMeta({}, 'u-1');

    expect(line('Created')).toHaveTextContent(`Created ${formatDate(CREATED)} by You`);
    expect(screen.queryByText(/^Modified /)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Your role/)).not.toBeInTheDocument();
  });

  it('names who else made the last edit', () => {
    renderMeta(editedByBob, 'u-1');

    expect(line('Modified')).toHaveTextContent(
      `Modified ${formatDate(EDITED)} by Bob Builder (@bob)`,
    );
  });

  it('says You for the user’s own edit of someone else’s memo, with their role on it', () => {
    renderMeta(editedByBob, 'u-2', 'MOD');

    expect(line('Created')).toHaveTextContent(/ by @alice$/);
    expect(line('Modified')).toHaveTextContent(/ by You$/);
    expect(screen.getByText('Your role: MOD')).toBeInTheDocument();
  });

  it('writes the details in Polish', async () => {
    await i18n.changeLanguage('pl');
    renderMeta(editedByBob, 'u-2', 'MOD');

    expect(line('Utworzono')).toHaveTextContent(`Utworzono ${formatDate(CREATED)} przez @alice`);
    expect(line('Zmieniono')).toHaveTextContent(/ przez Ciebie$/);
  });
});
