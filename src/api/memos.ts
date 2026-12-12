import { authFetch } from './session';
import type {
  Memo,
  MemoAssignment,
  MemoCreateRequest,
  MemoListQuery,
  MemoOnUser,
  MemoOnUserCreateRequest,
  MemoPage,
  MemoUpdateRequest,
  TagCount,
} from './types';

/** The API's path of a memo (the app's own address of it is utils/paths.ts's memoPath). */
const memoEndpoint = (memoUuid: string) => `/memos/${encodeURIComponent(memoUuid)}`;

/**
 * A page of the memos assigned to the signed-in user (including their own), newest first, with
 * their role on each. Pass the page's `nextCursor` as `cursor` for the next one.
 */
export const listMemos = (query: MemoListQuery = {}) => authFetch<MemoPage>('/memos', { query });

/** Creates a memo. Its author becomes its ADMIN. */
export const createMemo = (body: MemoCreateRequest) =>
  authFetch<Memo>('/memos/create', { method: 'POST', body });

/** The signed-in user's assignment to a memo, with the memo. */
export const getMemo = (memoUuid: string) => authFetch<MemoOnUser>(memoEndpoint(memoUuid));

/**
 * Changes a memo's title, content and tags; fields left out stay. Only its author, MODs
 * and ADMINs can do this.
 */
export const updateMemo = (memoUuid: string, body: MemoUpdateRequest) =>
  authFetch<Memo>(memoEndpoint(memoUuid), { method: 'PATCH', body });

/**
 * Deletes a memo for everyone it is assigned to, with its assignments and tag links.
 * Only its author and ADMINs can do this.
 */
export const deleteMemo = (memoUuid: string) =>
  authFetch<void>(memoEndpoint(memoUuid), { method: 'DELETE' });

/** Assigns a memo to another user. MODs can assign USER; ADMINs any role. */
export const assignMemo = (body: MemoOnUserCreateRequest) =>
  authFetch<MemoOnUser>('/memos/assign', { method: 'POST', body });

/** Everyone a memo is assigned to, oldest assignment first. */
export const listAssignments = (memoUuid: string) =>
  authFetch<MemoAssignment[]>(`${memoEndpoint(memoUuid)}/assignments`);

/**
 * Removes a user's assignment to a memo; removing your own leaves the memo. See
 * `canRemoveAssignment` for who may. The author's assignment can't be removed.
 */
export const removeAssignment = (memoUuid: string, userUuid: string) =>
  authFetch<void>(`${memoEndpoint(memoUuid)}/assignments/${encodeURIComponent(userUuid)}`, {
    method: 'DELETE',
  });

/** The tags on the signed-in user's memos, sorted by name, with how many memos carry each. */
export const listTags = () => authFetch<TagCount[]>('/tags');
