import type { Memo } from '../api/types';

/**
 * A memo with every field set, for tests that render one directly, which give only the fields
 * that matter to them. Tests of pages seed the fake API instead (`seedMemo` in handlers.ts).
 */
export const makeMemo = (overrides: Partial<Memo> = {}): Memo => {
  const createdAt = overrides.createdAt ?? '2026-02-01T00:00:00.000Z';
  return {
    uuid: 'm-1',
    title: 'Groceries',
    content: 'Milk',
    authorUuid: 'u-1',
    authorUsername: 'alice',
    authorDisplayName: null,
    createdAt,
    updatedAt: createdAt,
    updatedByUuid: null,
    updatedByUsername: null,
    updatedByDisplayName: null,
    version: 1,
    tags: [],
    ...overrides,
  };
};
