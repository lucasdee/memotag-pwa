import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  assignMemo,
  createMemo,
  deleteMemo,
  getMemo,
  listAssignments,
  listMemos,
  listTags,
  removeAssignment,
  updateMemo,
} from '../api/memos';
import { ApiError, hasStatus } from '../api/errors';
import type { MemoListItem, MemoOnUser, MemoPage, MemoUpdateRequest } from '../api/types';

export const memosKey = ['memos'] as const;
export const tagsKey = ['tags'] as const;
/**
 * The memo list, under `memosKey` so refetching the memos refetches it. A filtered list (a
 * search) adds its parameters after it, so `useForgetMemo` reaches every list.
 */
export const memoListKey = [...memosKey, 'list'] as const;
/** How many memos the list loads at a time. */
export const MEMO_PAGE_SIZE = 20;
/** One memo. It starts with `memosKey`, so refetching the memos refetches it too. */
export const memoKey = (memoUuid: string) => [...memosKey, memoUuid] as const;
/** A memo's assignees. It starts with `memoKey`, so it is refetched and dropped with it. */
export const assignmentsKey = (memoUuid: string) => [...memoKey(memoUuid), 'assignments'] as const;

/**
 * The loaded pages' entries in order, keeping those that include their memo (the API always
 * does; this only narrows the type).
 */
const listItems = (data: InfiniteData<MemoPage>): MemoListItem[] =>
  data.pages
    .flatMap((page) => page.items)
    .filter((item): item is MemoListItem => item.memo !== undefined);

/**
 * A search of the memo list: `q` in the title, and `all` or `any` of the tags. Empty values
 * don't filter.
 */
export type MemoSearch = { q: string; tags: string[]; match: 'all' | 'any' };

export const NO_MEMO_SEARCH: MemoSearch = { q: '', tags: [], match: 'all' };

/** How many characters a title search needs; shorter text doesn't search titles. */
export const MIN_TITLE_SEARCH_LENGTH = 2;

/**
 * The title to search for: `q` trimmed, or '' while it is shorter than
 * `MIN_TITLE_SEARCH_LENGTH` characters (counted as code points, so an emoji is one).
 */
export const titleSearch = (q: string) => {
  const title = q.trim();
  return [...title].length >= MIN_TITLE_SEARCH_LENGTH ? title : '';
};

/** Whether the search narrows the list at all. */
export const isMemoSearchActive = ({ q, tags }: MemoSearch) =>
  titleSearch(q) !== '' || tags.length > 0;

/**
 * The signed-in user's memos matching `search`, newest first, a page at a time:
 * `fetchNextPage` loads the next `MEMO_PAGE_SIZE`, while `hasNextPage` says there are more.
 * Each search has its own key, so a new one starts from the first page (the API's cursor
 * isn't tied to the filter), and the previous results stay shown until it loads.
 */
export const useMemosQuery = (search: MemoSearch = NO_MEMO_SEARCH) =>
  useInfiniteQuery({
    queryKey: [...memoListKey, search],
    queryFn: ({ pageParam }) =>
      listMemos({
        q: search.q || undefined,
        tags: search.tags,
        // The API's default; it only means something with tags.
        match: search.tags.length > 0 ? search.match : undefined,
        limit: MEMO_PAGE_SIZE,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: listItems,
    placeholderData: keepPreviousData,
  });

/** One memo with the signed-in user's role on it. */
export const useMemoQuery = (memoUuid: string) =>
  useQuery({
    queryKey: memoKey(memoUuid),
    queryFn: async (): Promise<MemoListItem> => {
      const item = await getMemo(memoUuid);
      // The API always includes the memo here; this only narrows the type.
      if (!item.memo) throw new ApiError(500, 'The memo is missing from the response');
      return { ...item, memo: item.memo };
    },
  });

/** The tags on the user's memos, for suggestions. */
export const useTagsQuery = () => useQuery({ queryKey: tagsKey, queryFn: listTags });

/** Memos and tag counts change together, so refetch both. */
const useInvalidateMemos = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: memosKey }),
      queryClient.invalidateQueries({ queryKey: tagsKey }),
    ]);
};

export const useCreateMemo = () => {
  const invalidate = useInvalidateMemos();
  return useMutation({ mutationFn: createMemo, onSuccess: invalidate });
};

/**
 * Saves changes to a memo. A 409 (the memo changed since `changes.expectedVersion`) or a 403
 * (it is gone, or the user may no longer edit it) also refetches the memo, so the form can
 * offer the other version, or see that the changes can't be saved to it any more.
 */
export const useUpdateMemo = () => {
  const invalidate = useInvalidateMemos();
  return useMutation({
    mutationFn: ({ memoUuid, changes }: { memoUuid: string; changes: MemoUpdateRequest }) =>
      updateMemo(memoUuid, changes),
    onSuccess: invalidate,
    onError: (error) => {
      if (hasStatus(error, 403, 409)) void invalidate();
    },
  });
};

/**
 * For a memo the user no longer has: it leaves the cached list right away, and its own
 * queries (the memo and its assignees) are dropped, so a page still showing it doesn't
 * refetch them; memos and tags are then refetched without waiting, so callers can
 * navigate away at once.
 */
const useForgetMemo = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateMemos();
  return (memoUuid: string) => {
    const without = (items: MemoOnUser[]) => items.filter((item) => item.memoUuid !== memoUuid);
    queryClient.setQueriesData<InfiniteData<MemoPage>>(
      { queryKey: memoListKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({ ...page, items: without(page.items) })),
        },
    );
    queryClient.removeQueries({ queryKey: memoKey(memoUuid) });
    void invalidate();
  };
};

/** Deletes a memo, then forgets it like `useForgetMemo`. */
export const useDeleteMemo = () => {
  const forget = useForgetMemo();
  return useMutation({
    mutationFn: deleteMemo,
    onSuccess: (_data, memoUuid) => forget(memoUuid),
  });
};

/**
 * Assigning doesn't change the caller's own list, so only the memo's assignees are
 * refetched.
 */
export const useAssignMemo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: assignMemo,
    onSuccess: (_data, { memoUuid }) =>
      queryClient.invalidateQueries({ queryKey: assignmentsKey(memoUuid) }),
  });
};

/** Everyone a memo is assigned to, oldest assignment first. */
export const useAssignmentsQuery = (memoUuid: string) =>
  useQuery({ queryKey: assignmentsKey(memoUuid), queryFn: () => listAssignments(memoUuid) });

type RemoveAssignmentVariables = {
  memoUuid: string;
  userUuid: string;
  /** Whether the user removes their own assignment, i.e. leaves the memo. */
  leaving: boolean;
};

/**
 * Removes an assignment and refetches the memo's assignees. Leaving a memo forgets it
 * like deleting does, as the user no longer has access. A 404 means someone else
 * already removed it, so the assignees are refetched then too.
 */
export const useRemoveAssignment = () => {
  const queryClient = useQueryClient();
  const forget = useForgetMemo();
  const refetchAssignments = (memoUuid: string) =>
    queryClient.invalidateQueries({ queryKey: assignmentsKey(memoUuid) });
  return useMutation({
    mutationFn: ({ memoUuid, userUuid }: RemoveAssignmentVariables) =>
      removeAssignment(memoUuid, userUuid),
    onSuccess: (_data, { memoUuid, leaving }) => {
      if (leaving) {
        forget(memoUuid);
        return;
      }
      return refetchAssignments(memoUuid);
    },
    onError: (error, { memoUuid }) => {
      if (hasStatus(error, 404)) void refetchAssignments(memoUuid);
    },
  });
};
