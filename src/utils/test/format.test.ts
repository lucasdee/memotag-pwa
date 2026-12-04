import { describe, expect, it } from 'vitest';
import { authorLabel, formatDate, formatDateTime, userLabel } from '../format';
import type { Memo } from '../../api/types';

const memo = (authorDisplayName: string | null): Memo => ({
  uuid: 'm',
  title: 'Title',
  content: 'Content',
  authorUuid: 'u',
  authorUsername: 'bob',
  authorDisplayName,
  createdAt: '2026-01-15T10:00:00.000Z',
  updatedAt: '2026-01-15T10:00:00.000Z',
  version: 1,
  tags: [],
});

describe('formatDate', () => {
  it('formats an ISO date in the locale, with the full year', () => {
    const expected = new Date('2026-01-15T10:00:00.000Z').toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe(expected);
    expect(formatDate('2026-01-15T10:00:00.000Z')).toContain('2026');
  });
});

describe('formatDateTime', () => {
  it('formats an ISO date and time in the locale', () => {
    const iso = '2026-01-15T10:05:00.000Z';
    const expected = new Date(iso).toLocaleString(undefined, {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    expect(formatDateTime(iso)).toBe(expected);
    expect(formatDateTime(iso)).toContain('2026');
  });
});

describe('userLabel', () => {
  it('shows the display name and username, or just the username', () => {
    expect(userLabel({ uuid: 'u', username: 'bob', displayName: 'Bob B' })).toBe('Bob B (@bob)');
    expect(userLabel({ uuid: 'u', username: 'carol', displayName: null })).toBe('@carol');
    expect(userLabel({ uuid: 'u', username: 'dan' })).toBe('@dan');
  });
});

describe('authorLabel', () => {
  it('labels a memo’s author like userLabel', () => {
    expect(authorLabel(memo('Bob B'))).toBe('Bob B (@bob)');
    expect(authorLabel(memo(null))).toBe('@bob');
  });
});
