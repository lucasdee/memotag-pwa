import { authFetch } from './session';
import type {
  ShoppingList,
  ShoppingListAssignment,
  ShoppingListCreateRequest,
  ShoppingListOnUser,
  ShoppingListOnUserCreateRequest,
  ShoppingListPage,
  ShoppingListQuery,
  ShoppingListTagCount,
  ShoppingListUpdateRequest,
} from './types';

/** The API's path of a list (the app's own address of it is utils/paths.ts's listPath). */
const listEndpoint = (listUuid: string) => `/shopping-lists/${encodeURIComponent(listUuid)}`;

/**
 * A page of the shopping lists assigned to the signed-in user (including their own), newest
 * first, with their role on each. Pass the page's `nextCursor` as `cursor` for the next one.
 */
export const listShoppingLists = (query: ShoppingListQuery = {}) =>
  authFetch<ShoppingListPage>('/shopping-lists', { query });

/** Creates a list. Its author becomes its ADMIN. */
export const createShoppingList = (body: ShoppingListCreateRequest) =>
  authFetch<ShoppingList>('/shopping-lists/create', { method: 'POST', body });

/** The signed-in user's assignment to a list, with the list. */
export const getShoppingList = (listUuid: string) =>
  authFetch<ShoppingListOnUser>(listEndpoint(listUuid));

/** Changes a list's title, description and tags; only its author, MODs and ADMINs can. */
export const updateShoppingList = (listUuid: string, body: ShoppingListUpdateRequest) =>
  authFetch<ShoppingList>(listEndpoint(listUuid), { method: 'PATCH', body });

/** Deletes a list for everyone it is assigned to; only its author and ADMINs can. */
export const deleteShoppingList = (listUuid: string) =>
  authFetch<void>(listEndpoint(listUuid), { method: 'DELETE' });

/** Assigns a list to another user. MODs can assign USER; ADMINs any role. */
export const assignShoppingList = (body: ShoppingListOnUserCreateRequest) =>
  authFetch<ShoppingListOnUser>('/shopping-lists/assign', { method: 'POST', body });

/** Everyone a list is assigned to, oldest assignment first. */
export const listListAssignments = (listUuid: string) =>
  authFetch<ShoppingListAssignment[]>(`${listEndpoint(listUuid)}/assignments`);

/** Removes a user's assignment to a list; removing your own leaves it. */
export const removeListAssignment = (listUuid: string, userUuid: string) =>
  authFetch<void>(`${listEndpoint(listUuid)}/assignments/${encodeURIComponent(userUuid)}`, {
    method: 'DELETE',
  });

/** The tags on the signed-in user's lists, sorted by name, with how many lists carry each. */
export const listShoppingListTags = () => authFetch<ShoppingListTagCount[]>('/tags/shopping-lists');
