import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  addItem,
  createShoppingList,
  deleteItem,
  deleteShoppingList,
  getShoppingList,
  listItems,
  listShoppingLists,
  listShoppingListTags,
  setItemChecked,
  setListCurrency,
  updateItem,
  updateShoppingList,
} from '../api/shoppingLists';
import { ApiError, hasStatus } from '../api/errors';
import { NO_MEMO_SEARCH, type MemoSearch } from './useMemos';
import { overviewKey } from './useOverview';
import type {
  ShoppingListEntry,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
  ShoppingListItemUpdateRequest,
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
/** A list's items, under `listKey`, so they are refetched and dropped with it. */
export const itemsKey = (listUuid: string) => [...listKey(listUuid), 'items'] as const;

/**
 * How often an open list and its items are refetched, so what others add or check shows up
 * (React Query pauses it while the tab is hidden). After a 403 it stops: the list is gone.
 */
export const LIST_POLL_MS = 15_000;
const poll = ({ state }: { state: { error: Error | null } }) =>
  hasStatus(state.error, 403) ? false : LIST_POLL_MS;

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

/** One list with the signed-in user's role on it; with `polled`, refetched every 15 s. */
export const useShoppingListQuery = (listUuid: string, { polled = false } = {}) =>
  useQuery({
    queryKey: listKey(listUuid),
    refetchInterval: polled && poll,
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
 * Sets a list's currency. A 409 (an item got a price meanwhile) or a 403 also refetches the
 * list and its items, so the page shows why.
 */
export const useSetListCurrency = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLists();
  return useMutation({
    mutationFn: ({ listUuid, currency }: { listUuid: string; currency: string }) =>
      setListCurrency(listUuid, currency),
    onSuccess: (list, { listUuid }) => {
      // The open list shows the new currency at once, rather than the old one until the refetch.
      queryClient.setQueryData<ShoppingListEntry>(
        listKey(listUuid),
        (entry) => entry && { ...entry, list },
      );
      return invalidate();
    },
    onError: (error) => {
      if (hasStatus(error, 403, 409)) void invalidate();
    },
  });
};

/**
 * For a list the user no longer has: it leaves the cached lists at once, and its own queries
 * are dropped, so a page still showing it doesn't refetch them (and get a 403), as is the Welcome
 * page's overview, which may show it.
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
    queryClient.removeQueries({ queryKey: overviewKey });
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

/** A list's items, oldest first, refetched every 15 s while it is open. */
export const useListItemsQuery = (listUuid: string) =>
  useQuery({
    queryKey: itemsKey(listUuid),
    queryFn: () => listItems(listUuid),
    refetchInterval: poll,
  });

/**
 * After an item changed: refetches the items, and for its counts the list, the lists and the
 * Welcome page's overview, which may be open by now. A 403 (the list is gone, or the user may no
 * longer edit it), a 404 (the item is gone) or a 409 (the list is full) means the items shown are
 * out of date too.
 */
const useRefreshItems = () => {
  const queryClient = useQueryClient();
  return (listUuid: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: itemsKey(listUuid) }),
      queryClient.invalidateQueries({ queryKey: listKey(listUuid), exact: true }),
      queryClient.invalidateQueries({ queryKey: listListKey }),
      queryClient.invalidateQueries({ queryKey: overviewKey }),
    ]);
};

/** Puts the API's answer for an item in the cached items at once, before the refetch. */
const useSetItems = () => {
  const queryClient = useQueryClient();
  return (listUuid: string, change: (items: ShoppingListItem[]) => ShoppingListItem[]) =>
    queryClient.setQueryData<ShoppingListItem[]>(
      itemsKey(listUuid),
      (items) => items && change(items),
    );
};

const replaced = (item: ShoppingListItem) => (items: ShoppingListItem[]) =>
  items.map((other) => (other.uuid === item.uuid ? item : other));

type ItemTarget = { listUuid: string; itemUuid: string };

export const useAddItem = () => {
  const refresh = useRefreshItems();
  const setItems = useSetItems();
  return useMutation({
    mutationFn: ({ listUuid, item }: { listUuid: string; item: ShoppingListItemCreateRequest }) =>
      addItem(listUuid, item),
    // Not waiting for the refetch: the item shows already, and the next one can be added.
    onSuccess: (item, { listUuid }) => {
      setItems(listUuid, (items) => [...items, item]);
      void refresh(listUuid);
    },
    onError: (error, { listUuid }) => {
      if (hasStatus(error, 403, 409)) void refresh(listUuid);
    },
  });
};

export const useDeleteItem = () => {
  const refresh = useRefreshItems();
  const setItems = useSetItems();
  return useMutation({
    mutationFn: ({ listUuid, itemUuid }: ItemTarget) => deleteItem(listUuid, itemUuid),
    onSuccess: (_data, { listUuid, itemUuid }) => {
      setItems(listUuid, (items) => items.filter((item) => item.uuid !== itemUuid));
      void refresh(listUuid);
    },
    onError: (error, { listUuid }) => {
      if (hasStatus(error, 403, 404)) void refresh(listUuid);
    },
  });
};

const itemChangeKey = (listUuid: string) => ['itemChange', listUuid] as const;

/** A change to an item: its new check state, or new values for its fields. */
type ItemChange = {
  item: ShoppingListItem;
  changes: ShoppingListItemUpdateRequest & { checked?: boolean };
};

/**
 * Saves changes to the list's items. Until the API has them, the items show them already
 * (`usePendingChanges`), so a dragged item doesn't jump back and a check shows at once; if saving
 * fails, they show what they had again. The list's changes are sent one at a time, so they reach
 * the API in the order they were made: checking and at once unchecking an item leaves it unchecked.
 */
const useItemChange = (
  listUuid: string,
  save: (itemUuid: string, changes: ItemChange['changes']) => Promise<ShoppingListItem>,
) => {
  const refresh = useRefreshItems();
  const setItems = useSetItems();
  return useMutation({
    mutationKey: itemChangeKey(listUuid),
    scope: { id: itemChangeKey(listUuid).join(':') },
    mutationFn: ({ item, changes }: ItemChange) => save(item.uuid, changes),
    onSuccess: (item) => setItems(listUuid, replaced(item)),
    // Also after success: a refetch that started before the change could bring the old values,
    // and this one cancels it. Not waited for, so the next change goes out at once: a change still
    // waiting shows over whatever the refetch brings.
    onSettled: () => {
      void refresh(listUuid);
    },
  });
};

/** Checks or unchecks an item; anyone the list is shared with may. */
export const useCheckItem = (listUuid: string) =>
  useItemChange(listUuid, (itemUuid, { checked = false }) =>
    setItemChecked(listUuid, itemUuid, checked),
  );

/** Changes an item's fields or category; only the list's author, MODs and ADMINs may. */
export const useUpdateItem = (listUuid: string) =>
  useItemChange(listUuid, (itemUuid, changes) => updateItem(listUuid, itemUuid, changes));

/**
 * The changes to the list's items still being saved, by item: what the items show meanwhile,
 * over what was loaded, so a refetch can't undo them. Later changes win.
 */
export const usePendingChanges = (listUuid: string): Map<string, ItemChange['changes']> => {
  const pending = new Map<string, ItemChange['changes']>();
  for (const { item, changes } of useMutationState({
    filters: { mutationKey: itemChangeKey(listUuid), status: 'pending' },
    select: (mutation) => mutation.state.variables as ItemChange,
  })) {
    pending.set(item.uuid, { ...pending.get(item.uuid), ...changes });
  }
  return pending;
};
