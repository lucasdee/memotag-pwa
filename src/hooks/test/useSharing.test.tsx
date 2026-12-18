import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { assignmentsKey, memoKey, memosKey, tagsKey, useMemosQuery } from '../useMemos';
import { useAssign, useAssignmentsQuery, useRemoveAssignment } from '../useSharing';
import { authoredBy, mockApi, otherUsers, seedList, seedMemo } from '../../test/handlers';
import { listAssignmentsKey, listKey, useShoppingListsQuery } from '../useShoppingLists';
import { createTestQueryClient, queryClientWrapper } from '../../test/renderWithProviders';

let queryClient: QueryClient;
let wrapper: ReturnType<typeof queryClientWrapper>;

beforeEach(() => {
  mockApi.session = true;
  queryClient = createTestQueryClient();
  wrapper = queryClientWrapper(queryClient);
});

const [bob, carol] = otherUsers;

describe('sharing a memo', () => {
  it('useAssign assigns a memo and refetches only its assignees', async () => {
    const { memo } = seedMemo();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useAssign(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ kind: 'memo', uuid: memo.uuid, userUuid: otherUsers[0].uuid }),
    );

    expect(mockApi.memos[0].assignees).toEqual([{ userUuid: otherUsers[0].uuid, role: 'USER' }]);
    expect(invalidate.mock.calls).toEqual([[{ queryKey: assignmentsKey(memo.uuid) }]]);
  });

  it('useAssignmentsQuery loads everyone the memo is assigned to', async () => {
    const { memo } = seedMemo();
    mockApi.memos[0].assignees.push({ userUuid: bob.uuid, role: 'MOD' });
    const { result } = renderHook(() => useAssignmentsQuery({ kind: 'memo', uuid: memo.uuid }), {
      wrapper,
    });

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
      result.current.mutateAsync({
        kind: 'memo',
        uuid: entry.memo.uuid,
        userUuid: bob.uuid,
        leaving: false,
      }),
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
        kind: 'memo',
        uuid: memo.uuid,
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
        .mutateAsync({ kind: 'memo', uuid: memo.uuid, userUuid: bob.uuid, leaving: false })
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
        .mutateAsync({ kind: 'memo', uuid: entry.memo.uuid, userUuid: carol.uuid, leaving: false })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(entry.assignees).toHaveLength(1);
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('sharing a list', () => {
  it('useAssign assigns a list and refetches only its assignees', async () => {
    const { list } = seedList();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useAssign(), { wrapper });

    await act(() =>
      result.current.mutateAsync({
        kind: 'list',
        uuid: list.uuid,
        userUuid: bob.uuid,
        role: 'MOD',
      }),
    );

    expect(mockApi.lists[0].assignees).toEqual([{ userUuid: bob.uuid, role: 'MOD' }]);
    expect(invalidate.mock.calls).toEqual([[{ queryKey: listAssignmentsKey(list.uuid) }]]);
  });

  it('useAssignmentsQuery loads everyone the list is assigned to', async () => {
    const entry = seedList({ role: 'USER', ...authoredBy(bob) });
    const { result } = renderHook(
      () => useAssignmentsQuery({ kind: 'list', uuid: entry.list.uuid }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((a) => [a.username, a.role])).toEqual([
      ['bob', 'ADMIN'],
      ['alice', 'USER'],
    ]);
  });

  it('useRemoveAssignment forgets a list the user left', async () => {
    const { list } = seedList({ title: 'Left', role: 'USER', ...authoredBy(bob) });
    seedList({ title: 'Kept' });
    const lists = renderHook(() => useShoppingListsQuery(), { wrapper });
    await waitFor(() => expect(lists.result.current.data).toHaveLength(2));
    queryClient.setQueryData(listKey(list.uuid), { listUuid: list.uuid });
    const { result } = renderHook(() => useRemoveAssignment(), { wrapper });

    await act(() =>
      result.current.mutateAsync({
        kind: 'list',
        uuid: list.uuid,
        userUuid: mockApi.user.uuid,
        leaving: true,
      }),
    );

    expect(lists.result.current.data?.map((entry) => entry.list.title)).toEqual(['Kept']);
    expect(queryClient.getQueryState(listKey(list.uuid))).toBeUndefined();
  });
});
