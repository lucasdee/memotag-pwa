import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import {
  listAssignmentsKey,
  listKey,
  listListKey,
  listTagsKey,
  LIST_PAGE_SIZE,
  shoppingListsKey,
  useCreateShoppingList,
  useDeleteShoppingList,
  useListTagsQuery,
  useShoppingListQuery,
  useShoppingListsQuery,
  useUpdateShoppingList,
} from '../useShoppingLists';
import { api, mockApi, seedList } from '../../test/handlers';
import { server } from '../../test/server';
import { createTestQueryClient, queryClientWrapper } from '../../test/renderWithProviders';

let queryClient: QueryClient;
let wrapper: ReturnType<typeof queryClientWrapper>;

beforeEach(() => {
  mockApi.session = true;
  queryClient = createTestQueryClient();
  wrapper = queryClientWrapper(queryClient);
});

describe('useShoppingListsQuery', () => {
  it('loads a page at a time, newest first', async () => {
    for (let day = 1; day <= LIST_PAGE_SIZE + 1; day++) {
      seedList({ title: `List ${day}`, createdAt: new Date(Date.UTC(2026, 0, day)).toISOString() });
    }
    const { result } = renderHook(() => useShoppingListsQuery(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(LIST_PAGE_SIZE));
    expect(result.current.data?.[0].list.title).toBe(`List ${LIST_PAGE_SIZE + 1}`);

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.data?.at(-1)?.list.title).toBe('List 1'));
    expect(result.current.hasNextPage).toBe(false);
  });

  it('sends the search, leaving out an empty title and the match without tags', async () => {
    const queries: string[] = [];
    server.use(
      http.get(api('/shopping-lists'), ({ request }) => {
        queries.push(new URL(request.url).search);
        return undefined;
      }),
    );
    const search = { q: 'milk', tags: ['home'], match: 'any' as const };

    renderHook(() => useShoppingListsQuery(search), { wrapper });
    renderHook(() => useShoppingListsQuery({ q: '', tags: [], match: 'any' }), { wrapper });

    await waitFor(() => expect(queries).toHaveLength(2));
    expect(queries).toContain('?q=milk&tags=home&match=any&limit=20');
    expect(queries).toContain('?limit=20');
  });

  it('sits under shoppingListsKey, as do a list and its assignees', () => {
    expect(listListKey.slice(0, 1)).toEqual(shoppingListsKey);
    expect(listKey('l-1').slice(0, 1)).toEqual(shoppingListsKey);
    expect(listAssignmentsKey('l-1').slice(0, 2)).toEqual(listKey('l-1'));
  });
});

describe('useShoppingListQuery', () => {
  it('loads one list with the user’s role on it', async () => {
    const { list } = seedList({ title: 'Groceries', role: 'MOD' });
    const { result } = renderHook(() => useShoppingListQuery(list.uuid), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({ role: 'MOD', list: { title: 'Groceries' } });
  });

  it('fails if the response has no list', async () => {
    server.use(
      http.get(api('/shopping-lists/:listUuid'), () =>
        HttpResponse.json({ listUuid: 'l-1', userUuid: 'u-1', role: 'USER' }),
      ),
    );
    const { result } = renderHook(() => useShoppingListQuery('l-1'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

it('useListTagsQuery loads how many lists carry each tag', async () => {
  seedList({ tags: ['home', 'shop'] });
  seedList({ tags: ['home'] });
  const { result } = renderHook(() => useListTagsQuery(), { wrapper });

  await waitFor(() =>
    expect(result.current.data).toEqual([
      { name: 'home', listCount: 2 },
      { name: 'shop', listCount: 1 },
    ]),
  );
});

describe('mutations', () => {
  it('useCreateShoppingList creates a list and refetches the lists and tags', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useCreateShoppingList(), { wrapper });

    await act(() => result.current.mutateAsync({ title: 'New', tags: ['x'] }));

    expect(mockApi.lists.map(({ list }) => [list.title, list.description])).toEqual([['New', '']]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shoppingListsKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: listTagsKey });
  });

  it('useUpdateShoppingList refetches the lists when the list changed meanwhile', async () => {
    const { list } = seedList({ title: 'Old', version: 2 });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateShoppingList(), { wrapper });

    await act(() =>
      result.current
        .mutateAsync({ listUuid: list.uuid, changes: { title: 'New', expectedVersion: 1 } })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(list.title).toBe('Old');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shoppingListsKey });
  });

  it('useUpdateShoppingList leaves the cache alone on other errors', async () => {
    server.use(
      http.patch(api('/shopping-lists/:listUuid'), () =>
        HttpResponse.json({ message: 'Down' }, { status: 503 }),
      ),
    );
    const { list } = seedList();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateShoppingList(), { wrapper });

    await act(() =>
      result.current
        .mutateAsync({ listUuid: list.uuid, changes: { title: 'New' } })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('useDeleteShoppingList drops the list and its queries from the cache', async () => {
    const { list } = seedList({ title: 'Gone' });
    seedList({ title: 'Kept' });
    const lists = renderHook(() => useShoppingListsQuery(), { wrapper });
    await waitFor(() => expect(lists.result.current.data).toHaveLength(2));
    queryClient.setQueryData(listKey(list.uuid), { listUuid: list.uuid });
    queryClient.setQueryData(listAssignmentsKey(list.uuid), []);
    const { result } = renderHook(() => useDeleteShoppingList(), { wrapper });

    await act(() => result.current.mutateAsync(list.uuid));

    expect(lists.result.current.data?.map((entry) => entry.list.title)).toEqual(['Kept']);
    expect(queryClient.getQueryState(listKey(list.uuid))).toBeUndefined();
    expect(queryClient.getQueryState(listAssignmentsKey(list.uuid))).toBeUndefined();
    expect(mockApi.lists).toHaveLength(1);
  });
});
