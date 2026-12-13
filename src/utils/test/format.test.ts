import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n/i18n';
import { stubBrowserLanguages } from '../../test/browserLanguages';
import { authorLabel, formatClock, formatDate, formatDateTime, userLabel } from '../format';
import { makeMemo } from '../../test/memos';

const memo = (authorDisplayName: string | null) =>
  makeMemo({ authorUsername: 'bob', authorDisplayName });

// In the browser's language: jsdom's is en-US, whatever the machine's locale. The time
// depends on the machine's time zone, so the expected texts are computed.
describe('formatDate', () => {
  it('formats an ISO date in the browser’s locale, with the full year', () => {
    const expected = new Date('2026-01-15T10:00:00.000Z').toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe(expected);
    expect(formatDate('2026-01-15T10:00:00.000Z')).toContain('2026');
  });
});

describe('formatDateTime', () => {
  it('formats an ISO date and time in the browser’s locale', () => {
    const iso = '2026-01-15T10:05:00.000Z';
    const expected = new Date(iso).toLocaleString('en-US', {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    expect(formatDateTime(iso)).toBe(expected);
    expect(formatDateTime(iso)).toContain('2026');
  });
});

describe('formatClock', () => {
  // A local time, so the texts don't depend on the machine's time zone.
  const date = new Date(2026, 11, 13, 14, 5);

  it('shows the day, short month and time without the year', () => {
    expect(formatClock(date)).toBe(
      date.toLocaleString('en-US', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }),
    );
    expect(formatClock(date)).toMatch(/^Dec 13, 2:05\sPM$/);
    expect(formatClock(new Date(2026, 11, 13, 9, 5))).toMatch(/^Dec 13, 9:05\sAM$/);
  });

  it('follows the app’s language', async () => {
    await i18n.changeLanguage('pl');

    expect(formatClock(date)).toBe('13 gru, 14:05');
  });
});

describe('userLabel', () => {
  it('shows the display name and username, or just the username', () => {
    expect(userLabel({ username: 'bob', displayName: 'Bob B' })).toBe('Bob B (@bob)');
    expect(userLabel({ username: 'carol', displayName: null })).toBe('@carol');
    expect(userLabel({ username: 'dan' })).toBe('@dan');
  });
});

describe('authorLabel', () => {
  it('labels a memo’s author like userLabel', () => {
    expect(authorLabel(memo('Bob B'))).toBe('Bob B (@bob)');
    expect(authorLabel(memo(null))).toBe('@bob');
  });
});

describe('dates in the app’s language', () => {
  afterEach(() => vi.restoreAllMocks());

  it('writes dates in Polish when the app is in Polish', async () => {
    await i18n.changeLanguage('pl');

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('15 stycznia 2026');
  });

  it('writes English dates as the browser’s English does', () => {
    stubBrowserLanguages(['en-GB']);

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('15 January 2026');
  });

  it('writes English dates in English when the browser prefers a language the app lacks', () => {
    stubBrowserLanguages(['de-DE', 'en-US']);

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('January 15, 2026');
  });
});
