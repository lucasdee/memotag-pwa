import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import {
  assignmentsKey,
  memoKey,
  memoListKey,
  memosKey,
  MEMO_PAGE_SIZE,
  tagsKey,
  useAssignMemo,
  useAssignmentsQuery,
  useRemoveAssignment,
  useCreateMemo,
  useDeleteMemo,
  useMemoQuery,
  useMemosQuery,
  useTagsQuery,
  useUpdateMemo,
  isMemoSearchActive,
  titleSearch,
  type MemoSearch,
} from '../useMemos';
import { api, authoredBy, mockApi, otherUsers, seedMemo } from '../../test/handlers';
import { server } from '../../test/server';
import { createTestQueryClient, queryClientWrapper } from '../../test/renderWithProviders';

let queryClient: QueryClient;
let wrapper: ReturnType<typeof queryClientWrapper>;

beforeEach(() => {
  mockApi.session = true;
  queryClient = createTestQueryClient();
  wrapper = queryClientWrapper(queryClient);
});

/** Seeds `count` memos created a day apart, titled 01, 02, … from the oldest. */
const seedMemos = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    seedMemo({
      title: String(i + 1).padStart(2, '0'),
      createdAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    }),
  );

const titles = (items?: { memo: { title: string } }[]) => items?.map((i) => i.memo.title);

const noTags: Omit<MemoSearch, 'q'> = { tags: [], match: 'all' };

describe('titleSearch', () => {
  it.each([
    ['', ''],
    [' a ', ''],
    ['ab', 'ab'],
    ['  ab ', 'ab'],
    ['😀', ''],
    ['😀😀', '😀😀'],
  ])('makes %j the title search %j', (q, expected) => {
    expect(titleSearch(q)).toBe(expected);
  });

  it('decides whether a search is active', () => {
    expect(isMemoSearchActive({ ...noTags, q: 'a' })).toBe(false);
    expect(isMemoSearchActive({ ...noTags, q: 'ab' })).toBe(true);
    expect(isMemoSearchActive({ q: 'a', tags: ['home'], match: 'all' })).toBe(true);
  });
});

describe('useMemosQuery', () => {
  it("loads the user's memos, newest first", async () => {
    seedMemo({ title: 'First' });
    seedMemo({ title: 'Second' });

    const { result } = renderHook(() => useMemosQuery(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(titles(result.current.data)).toEqual(['Second', 'First']);
    expect(result.current.hasNextPage).toBe(false);
  });

  it('loads a page at a time, continuing after the last memo loaded', async () => {
    seedMemos(MEMO_PAGE_SIZE + 2);
    const { result } = renderHook(() => useMemosQuery(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(MEMO_PAGE_SIZE));
    expect(titles(result.current.data)?.[0]).toBe('22');
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.data).toHaveLength(MEMO_PAGE_SIZE + 2));
    expect(titles(result.current.data)?.slice(-3)).toEqual(['03', '02', '01']);
    expect(new Set(titles(result.current.data)).size).toBe(MEMO_PAGE_SIZE + 2);
    expect(result.current.hasNextPage).toBe(false);
  });

  it('sits under memosKey, so invalidating the memos refetches the list', () => {
    expect(memoListKey.slice(0, memosKey.length)).toEqual(memosKey);
  });

  describe('with a search', () => {
    /** The query string of every request for the list, from now on. */
    const listRequests = () => {
      const queries: string[] = [];
      server.use(
        http.get(api('/memos'), ({ request }) => {
          queries.push(new URL(request.url).search);
          return undefined;
        }),
      );
      return queries;
    };

    it('sends the title and the tags with how to match them', async () => {
      const queries = listRequests();
      seedMemo({ title: 'Weekly plan', tags: ['home'] });
      seedMemo({ title: 'Plan', tags: ['work'] });
      seedMemo({ title: 'Report', tags: ['home'] });

      const { result } = renderHook(
        () => useMemosQuery({ q: 'plan', tags: ['home', 'work'], match: 'any' }),
        { wrapper },
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(titles(result.current.data)?.sort()).toEqual(['Plan', 'Weekly plan']);
      expect(queries).toEqual(['?q=plan&tags=home&tags=work&match=any&limit=20']);
    });

    it('leaves out an empty title, and the match without tags', async () => {
      const queries = listRequests();

      const { result } = renderHook(() => useMemosQuery({ q: '', tags: [], match: 'any' }), {
        wrapper,
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(queries).toEqual(['?limit=20']);
    });

    it('starts a new search from the first page, showing the previous results meanwhile', async () => {
      seedMemos(MEMO_PAGE_SIZE + 1);
      const { result, rerender } = renderHook((q: string) => useMemosQuery({ ...noTags, q }), {
        wrapper,
        initialProps: '',
      });
      await waitFor(() => expect(result.current.hasNextPage).toBe(true));
      await act(() => result.current.fetchNextPage());
      await waitFor(() => expect(result.current.data).toHaveLength(MEMO_PAGE_SIZE + 1));

      rerender('01');

      expect(result.current.isPlaceholderData).toBe(true);
      expect(result.current.data).toHaveLength(MEMO_PAGE_SIZE + 1);
      await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
      expect(titles(result.current.data)).toEqual(['01']);
      expect(result.current.hasNextPage).toBe(false);
    });
  });
});

describe('useMemoQuery', () => {
  it('loads one memo with the user’s role on it', async () => {
    const { memo } = seedMemo({ title: 'Groceries', role: 'MOD' });

    const { result } = renderHook(() => useMemoQuery(memo.uuid), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({ role: 'MOD', memo });
  });

  it('is refetched along with the memo list', () => {
    expect(memoKey('m-1').slice(0, memosKey.length)).toEqual(memosKey);
  });

  it('fails if the response has no memo', async () => {
    const { memo } = seedMemo();
    server.use(
      http.get(api('/memos/:memoUuid'), () =>
        HttpResponse.json({ memoUuid: memo.uuid, role: 'USER' }),
      ),
    );

    const { result } = renderHook(() => useMemoQuery(memo.uuid), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useTagsQuery', () => {
  it('loads the tag counts', async () => {
    seedMemo({ tags: ['home'] });

    const { result } = renderHook(() => useTagsQuery(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([{ name: 'home', memoCount: 1 }]));
  });
});

describe('mutations', () => {
  it('useCreateMemo creates a memo and refetches memos and tags', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useCreateMemo(), { wrapper });

    await act(() => result.current.mutateAsync({ title: 'New', content: 'Body', tags: ['x'] }));

    expect(mockApi.memos.map((m) => m.memo.title)).toEqual(['New']);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memosKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tagsKey });
  });

  it('useUpdateMemo saves the changes and refetches memos and tags', async () => {
    const { memo } = seedMemo({ title: 'Old' });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateMemo(), { wrapper });

    const saved = await act(() =>
      result.current.mutateAsync({ memoUuid: memo.uuid, changes: { title: 'New' } }),
    );

    expect(saved.title).toBe('New');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memosKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tagsKey });
  });

  it('useDeleteMemo drops the memo from the cache, then refetches memos and tags', async () => {
    const { memo } = seedMemo({ title: 'Gone' });
    seedMemo({ title: 'Kept' });
    const list = renderHook(() => useMemosQuery(), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(2));
    queryClient.setQueryData(memoKey(memo.uuid), { memoUuid: memo.uuid });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useDeleteMemo(), { wrapper });

    await act(() => result.current.mutateAsync(memo.uuid));

    expect(mockApi.memos.map((m) => m.memo.title)).toEqual(['Kept']);
    expect(list.result.current.data?.map((i) => i.memo.title)).toEqual(['Kept']);
    expect(queryClient.getQueryState(memoKey(memo.uuid))).toBeUndefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memosKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tagsKey });
  });

  it('useDeleteMemo drops the memo from every loaded page', async () => {
    const [oldest] = seedMemos(MEMO_PAGE_SIZE + 1);
    const list = renderHook(() => useMemosQuery(), { wrapper });
    await waitFor(() => expect(list.result.current.hasNextPage).toBe(true));
    await act(() => list.result.current.fetchNextPage());
    await waitFor(() => expect(list.result.current.data).toHaveLength(MEMO_PAGE_SIZE + 1));
    // Hold the refetch that follows, to see what the cache shows before it.
    server.use(http.get(api('/memos'), () => new Promise<never>(() => {})));
    const { result } = renderHook(() => useDeleteMemo(), { wrapper });

    await act(() => result.current.mutateAsync(oldest.memo.uuid));

    expect(list.result.current.data).toHaveLength(MEMO_PAGE_SIZE);
    expect(titles(list.result.current.data)).not.toContain('01');
  });

  it('useDeleteMemo drops the memo from a searched list too', async () => {
    const { memo } = seedMemo({ title: 'Plan A' });
    seedMemo({ title: 'Plan B' });
    const list = renderHook(() => useMemosQuery({ ...noTags, q: 'plan' }), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(2));
    server.use(http.get(api('/memos'), () => new Promise<never>(() => {})));
    const { result } = renderHook(() => useDeleteMemo(), { wrapper });

    await act(() => result.current.mutateAsync(memo.uuid));

    expect(titles(list.result.current.data)).toEqual(['Plan B']);
  });

  it('useDeleteMemo leaves the cache alone when the API refuses', async () => {
    const { memo } = seedMemo({ role: 'MOD', ...authoredBy(otherUsers[0]) });
    queryClient.setQueryData(memoKey(memo.uuid), { memoUuid: memo.uuid });
    const { result } = renderHook(() => useDeleteMemo(), { wrapper });

    await act(() => result.current.mutateAsync(memo.uuid).catch(() => undefined));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(memoKey(memo.uuid))).toEqual({ memoUuid: memo.uuid });
  });

  it('useDeleteMemo drops the memo’s assignees along with it', async () => {
    const { memo } = seedMemo();
    queryClient.setQueryData(assignmentsKey(memo.uuid), []);
    const { result } = renderHook(() => useDeleteMemo(), { wrapper });

    await act(() => result.current.mutateAsync(memo.uuid));

    expect(queryClient.getQueryState(assignmentsKey(memo.uuid))).toBeUndefined();
  });

  it('useAssignMemo assigns and refetches only the memo’s assignees', async () => {
    const { memo } = seedMemo();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useAssignMemo(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ memoUuid: memo.uuid, userUuid: otherUsers[0].uuid }),
    );

    expect(mockApi.memos[0].assignees).toEqual([{ userUuid: otherUsers[0].uuid, role: 'USER' }]);
    expect(invalidate.mock.calls).toEqual([[{ queryKey: assignmentsKey(memo.uuid) }]]);
  });
});

describe('assignments', () => {
  const [bob, carol] = otherUsers;

  it('assignmentsKey sits under the memo, so the memo’s refetches include it', () => {
    expect(assignmentsKey('m')).toEqual([...memoKey('m'), 'assignments']);
  });

  it('useAssignmentsQuery loads everyone the memo is assigned to', async () => {
    const { memo } = seedMemo();
    mockApi.memos[0].assignees.push({ userUuid: bob.uuid, role: 'MOD' });
    const { result } = renderHook(() => useAssignmentsQuery(memo.uuid), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((a) => [a.username, a.role])).toEqual([
      ['alice', 'ADMIN'],
      ['bob', 'MOD'],
    ]);
  });

  it('useRemoveAssignment removes someone else and refetches only the assignees', async () => {
    const entry = seedMemo();
    entry.assignees.push(
      { userUuid: bob.uuid, role: 'USER' },
      { userUuid: carol.uuid, role: 'USER' },
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useRemoveAssignment(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ memoUuid: entry.memo.uuid, userUuid: bob.uuid, leaving: false }),
    );

    expect(entry.assignees.map((a) => a.userUuid)).toEqual([carol.uuid]);
    expect(invalidate.mock.calls).toEqual([[{ queryKey: assignmentsKey(entry.memo.uuid) }]]);
  });

  it('useRemoveAssignment forgets a memo the user left, like a deleted one', async () => {
    const { memo } = seedMemo({ title: 'Left', role: 'USER', ...authoredBy(bob) });
    seedMemo({ title: 'Kept' });
    const list = renderHook(() => useMemosQuery(), { wrapper });
    await waitFor(() => expect(list.result.current.data).toHaveLength(2));
    queryClient.setQueryData(memoKey(memo.uuid), { memoUuid: memo.uuid });
    queryClient.setQueryData(assignmentsKey(memo.uuid), []);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useRemoveAssignment(), { wrapper });

    await act(() =>
      result.current.mutateAsync({
        memoUuid: memo.uuid,
        userUuid: mockApi.user.uuid,
        leaving: true,
      }),
    );

    expect(list.result.current.data?.map((i) => i.memo.title)).toEqual(['Kept']);
    expect(queryClient.getQueryState(memoKey(memo.uuid))).toBeUndefined();
    expect(queryClient.getQueryState(assignmentsKey(memo.uuid))).toBeUndefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memosKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tagsKey });
  });

  it('useRemoveAssignment refetches the assignees when the assignment is already gone', async () => {
    const { memo } = seedMemo();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useRemoveAssignment(), { wrapper });

    await act(() =>
      result.current
        .mutateAsync({ memoUuid: memo.uuid, userUuid: bob.uuid, leaving: false })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: assignmentsKey(memo.uuid) });
  });

  it('useRemoveAssignment leaves the cache alone when the API refuses', async () => {
    const entry = seedMemo({ role: 'USER', ...authoredBy(bob) });
    entry.assignees.push({ userUuid: carol.uuid, role: 'USER', assignedByUuid: bob.uuid });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useRemoveAssignment(), { wrapper });

    await act(() =>
      result.current
        .mutateAsync({ memoUuid: entry.memo.uuid, userUuid: carol.uuid, leaving: false })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(entry.assignees).toHaveLength(1);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
