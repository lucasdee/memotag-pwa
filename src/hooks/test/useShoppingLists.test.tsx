import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import {
  itemsKey,
  LIST_POLL_MS,
  listAssignmentsKey,
  listKey,
  listListKey,
  listTagsKey,
  LIST_PAGE_SIZE,
  shoppingListsKey,
  useAddItem,
  useCheckItem,
  useCreateShoppingList,
  useDeleteShoppingList,
  useListItemsQuery,
  usePendingChanges,
  useListTagsQuery,
  useShoppingListQuery,
  useShoppingListsQuery,
  useUpdateShoppingList,
} from '../useShoppingLists';
import { api, mockApi, seedItem, seedList } from '../../test/handlers';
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

describe('items', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('useListItemsQuery refetches the items every 15 s, so others’ changes show up', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const entry = seedList();
    seedItem(entry, { name: 'Milk' });
    const { result } = renderHook(() => useListItemsQuery(entry.list.uuid), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    seedItem(entry, { name: 'Eggs' });
    await act(() => vi.advanceTimersByTimeAsync(LIST_POLL_MS));

    await waitFor(() =>
      expect(result.current.data?.map((item) => item.name)).toEqual(['Milk', 'Eggs']),
    );
  });

  it('useAddItem shows the new item at once, and refetches the counts', async () => {
    const entry = seedList();
    queryClient.setQueryData(itemsKey(entry.list.uuid), []);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useAddItem(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ listUuid: entry.list.uuid, item: { name: 'Milk' } }),
    );

    expect(queryClient.getQueryData(itemsKey(entry.list.uuid))).toEqual(entry.items);
    expect(entry.list.itemCount).toBe(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: listListKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: listKey(entry.list.uuid), exact: true });
  });

  it('useCheckItem shows checks at once, and saves them in the order they were made', async () => {
    const entry = seedList();
    const item = seedItem(entry, { name: 'Milk' });
    const sent: boolean[] = [];
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.put(api('/shopping-lists/:listUuid/items/:itemUuid/checked'), async ({ request }) => {
        sent.push(((await request.clone().json()) as { checked: boolean }).checked);
        // The first one is slow: the second must still wait for it.
        if (sent.length === 1) await held;
        return undefined;
      }),
    );
    const { result } = renderHook(
      () => ({
        check: useCheckItem(entry.list.uuid),
        pending: usePendingChanges(entry.list.uuid),
      }),
      { wrapper },
    );

    act(() => {
      result.current.check.mutate({ item, changes: { checked: true } });
      result.current.check.mutate({ item, changes: { checked: false } });
    });

    await waitFor(() => expect(result.current.pending.get(item.uuid)).toEqual({ checked: false }));
    expect(sent).toEqual([true]);
    release();
    await waitFor(() => expect(result.current.pending.size).toBe(0));
    expect(sent).toEqual([true, false]);
    expect(entry.items[0].checked).toBe(false);
  });
});

it('useCheckItem sends the next check without waiting for the refetch after the last', async () => {
  const entry = seedList();
  const milk = seedItem(entry, { name: 'Milk' });
  const eggs = seedItem(entry, { name: 'Eggs' });
  const { result } = renderHook(
    () => ({ items: useListItemsQuery(entry.list.uuid), check: useCheckItem(entry.list.uuid) }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.items.data).toHaveLength(2));
  // From now on, refetching the items never finishes.
  server.use(
    http.get(api('/shopping-lists/:listUuid/items'), () => new Promise<undefined>(() => {})),
  );

  act(() => {
    result.current.check.mutate({ item: milk, changes: { checked: true } });
    result.current.check.mutate({ item: eggs, changes: { checked: true } });
  });

  await waitFor(() => expect(entry.items.map(({ checked }) => checked)).toEqual([true, true]));
});
