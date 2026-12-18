import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readMemoDraft,
  removeMemoDraft,
  listDrafts,
  removeUserDrafts,
  saveMemoDraft,
  type MemoDraft,
} from '../memoDrafts';

const draft = (title: string): MemoDraft => ({
  values: { title, content: 'Changed', tags: ['work'] },
  base: { title: 'Original', content: 'Text', tags: [] },
  savedAt: '2026-12-03T10:00:00.000Z',
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('memo drafts', () => {
  it('keeps a draft per user and memo, and one for a new memo', () => {
    saveMemoDraft('alice', 'memo-1', draft('One'));
    saveMemoDraft('alice', null, draft('New'));
    saveMemoDraft('bob', 'memo-1', draft('Bob’s'));

    expect(readMemoDraft('alice', 'memo-1')).toEqual(draft('One'));
    expect(readMemoDraft('alice', null)).toEqual(draft('New'));
    expect(readMemoDraft('bob', 'memo-1')).toEqual(draft('Bob’s'));
    expect(readMemoDraft('alice', 'memo-2')).toBeNull();
  });

  it('keeps the version the changes were made to', () => {
    saveMemoDraft('alice', 'memo-1', { ...draft('One'), baseVersion: 3 });

    expect(readMemoDraft('alice', 'memo-1')?.baseVersion).toBe(3);
  });

  it('removes one draft', () => {
    saveMemoDraft('alice', 'memo-1', draft('One'));
    saveMemoDraft('alice', null, draft('New'));

    removeMemoDraft('alice', 'memo-1');

    expect(readMemoDraft('alice', 'memo-1')).toBeNull();
    expect(readMemoDraft('alice', null)).toEqual(draft('New'));
  });

  it('removes all of one user’s drafts and nothing else', () => {
    saveMemoDraft('alice', 'memo-1', draft('One'));
    saveMemoDraft('alice', null, draft('New'));
    saveMemoDraft('bob', 'memo-1', draft('Bob’s'));
    localStorage.setItem('themePreference', 'dark');

    listDrafts.save('alice', 'list-1', draft('List'));

    removeUserDrafts('alice');

    expect(readMemoDraft('alice', 'memo-1')).toBeNull();
    expect(listDrafts.read('alice', 'list-1')).toBeNull();
    expect(readMemoDraft('alice', null)).toBeNull();
    expect(readMemoDraft('bob', 'memo-1')).toEqual(draft('Bob’s'));
    expect(localStorage.getItem('themePreference')).toBe('dark');
  });

  it.each([
    ['not JSON', '{'],
    ['the wrong shape', JSON.stringify({ values: { title: 1 } })],
    [
      'tags that are not strings',
      JSON.stringify({ ...draft('X'), base: { ...draft('X').base, tags: [1] } }),
    ],
    ['a base version that is not a number', JSON.stringify({ ...draft('X'), baseVersion: '1' })],
  ])('ignores a stored draft that is %s', (_, stored) => {
    localStorage.setItem('memoDraft:alice:memo-1', stored);

    expect(readMemoDraft('alice', 'memo-1')).toBeNull();
  });

  it('does without drafts when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    expect(() => saveMemoDraft('alice', 'memo-1', draft('One'))).not.toThrow();
    expect(readMemoDraft('alice', 'memo-1')).toBeNull();
    expect(() => removeUserDrafts('alice')).not.toThrow();
  });
});
