import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  createShoppingList,
  deleteShoppingList,
  getShoppingList,
  listShoppingLists,
  listShoppingListTags,
  updateShoppingList,
} from '../api/shoppingLists';
import { ApiError, hasStatus } from '../api/errors';
import { NO_MEMO_SEARCH, type MemoSearch } from './useMemos';
import type {
  ShoppingListEntry,
  ShoppingListOnUser,
  ShoppingListPage,
  ShoppingListUpdateRequest,
} from '../api/types';

// Shopping lists are cached like memos (useMemos.ts): hierarchical keys, so refetching the
// lists refetches an open list and dropping a list drops its assignees, and a search of its own.

export const shoppingListsKey = ['shoppingLists'] as const;
export const listTagsKey = ['shoppingListTags'] as const;
/** The lists' list, under `shoppingListsKey`; a search adds its parameters after it. */
export const listListKey = [...shoppingListsKey, 'list'] as const;
/** How many lists a page loads. */
export const LIST_PAGE_SIZE = 20;
/** One list. It starts with `shoppingListsKey`, so refetching the lists refetches it too. */
export const listKey = (listUuid: string) => [...shoppingListsKey, listUuid] as const;
/** A list's assignees, under `listKey`, so they are refetched and dropped with it. */
export const listAssignmentsKey = (listUuid: string) =>
  [...listKey(listUuid), 'assignments'] as const;

/** The loaded pages' entries in order, keeping those that include their list (all do). */
const entries = (data: InfiniteData<ShoppingListPage>): ShoppingListEntry[] =>
  data.pages
    .flatMap((page) => page.items)
    .filter((item): item is ShoppingListEntry => item.list !== undefined);

/**
 * The signed-in user's lists matching `search`, newest first, a page at a time. The search's
 * title also matches the names of a list's items (the API's `q`). Each search has its own key,
 * so a new one starts from the first page, and the previous results stay shown until it loads.
 */
export const useShoppingListsQuery = (search: MemoSearch = NO_MEMO_SEARCH) =>
  useInfiniteQuery({
    queryKey: [...listListKey, search],
    queryFn: ({ pageParam }) =>
      listShoppingLists({
        q: search.q || undefined,
        tags: search.tags,
        match: search.tags.length > 0 ? search.match : undefined,
        limit: LIST_PAGE_SIZE,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: entries,
    placeholderData: keepPreviousData,
  });

/** One list with the signed-in user's role on it. */
export const useShoppingListQuery = (listUuid: string) =>
  useQuery({
    queryKey: listKey(listUuid),
    queryFn: async (): Promise<ShoppingListEntry> => {
      const entry = await getShoppingList(listUuid);
      // The API always includes the list here; this only narrows the type.
      if (!entry.list) throw new ApiError(500, 'The list is missing from the response');
      return { ...entry, list: entry.list };
    },
  });

/** The tags on the user's lists, for suggestions and the search. */
export const useListTagsQuery = () =>
  useQuery({ queryKey: listTagsKey, queryFn: listShoppingListTags });

/** Lists and their tag counts change together, so refetch both. */
const useInvalidateLists = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: shoppingListsKey }),
      queryClient.invalidateQueries({ queryKey: listTagsKey }),
    ]);
};

export const useCreateShoppingList = () => {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: createShoppingList, onSuccess: invalidate });
};

/**
 * Saves changes to a list. A 409 (it changed since `changes.expectedVersion`) or a 403 (it is
 * gone, or the user may no longer edit it) also refetches it, as for memos.
 */
export const useUpdateShoppingList = () => {
  const invalidate = useInvalidateLists();
  return useMutation({
    mutationFn: ({ listUuid, changes }: { listUuid: string; changes: ShoppingListUpdateRequest }) =>
      updateShoppingList(listUuid, changes),
    onSuccess: invalidate,
    onError: (error) => {
      if (hasStatus(error, 403, 409)) void invalidate();
    },
  });
};

/**
 * For a list the user no longer has: it leaves the cached lists at once, and its own queries
 * are dropped, so a page still showing it doesn't refetch them (and get a 403).
 */
export const useForgetShoppingList = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLists();
  return (listUuid: string) => {
    const without = (items: ShoppingListOnUser[]) =>
      items.filter((item) => item.listUuid !== listUuid);
    queryClient.setQueriesData<InfiniteData<ShoppingListPage>>(
      { queryKey: listListKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({ ...page, items: without(page.items) })),
        },
    );
    queryClient.removeQueries({ queryKey: listKey(listUuid) });
    void invalidate();
  };
};

/** Deletes a list, then forgets it like `useForgetShoppingList`. */
export const useDeleteShoppingList = () => {
  const forget = useForgetShoppingList();
  return useMutation({
    mutationFn: deleteShoppingList,
    onSuccess: (_data, listUuid) => forget(listUuid),
  });
};
