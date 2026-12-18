import { authFetch } from './session';
import type {
  ShoppingList,
  ShoppingListAssignment,
  ShoppingListCreateRequest,
  ShoppingListCurrencyRequest,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
  ShoppingListItemUpdateRequest,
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

/**
 * Sets the currency of a list's prices; only its author, MODs and ADMINs can, and only while no
 * item has a price (409 SHOPPING_LIST_CURRENCY_LOCKED).
 */
export const setListCurrency = (listUuid: string, currency: string) =>
  authFetch<ShoppingList>(`${listEndpoint(listUuid)}/currency`, {
    method: 'PUT',
    body: { currency } satisfies ShoppingListCurrencyRequest,
  });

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

/** A list's items, oldest first. Anyone the list is shared with may read them. */
export const listItems = (listUuid: string) =>
  authFetch<ShoppingListItem[]>(`${listEndpoint(listUuid)}/items`);

/** Adds an item; only the list's author, MODs and ADMINs can. At most 200 items a list. */
export const addItem = (listUuid: string, body: ShoppingListItemCreateRequest) =>
  authFetch<ShoppingListItem>(`${listEndpoint(listUuid)}/items`, { method: 'POST', body });

const itemEndpoint = (listUuid: string, itemUuid: string) =>
  `${listEndpoint(listUuid)}/items/${encodeURIComponent(itemUuid)}`;

/** Changes an item; null removes an optional field. The last change wins. */
export const updateItem = (
  listUuid: string,
  itemUuid: string,
  body: ShoppingListItemUpdateRequest,
) => authFetch<ShoppingListItem>(itemEndpoint(listUuid, itemUuid), { method: 'PATCH', body });

export const deleteItem = (listUuid: string, itemUuid: string) =>
  authFetch<void>(itemEndpoint(listUuid, itemUuid), { method: 'DELETE' });

/**
 * Checks or unchecks an item, which anyone the list is shared with may. It sets the state rather
 * than toggling it, so two people tapping the same item don't undo each other.
 */
export const setItemChecked = (listUuid: string, itemUuid: string, checked: boolean) =>
  authFetch<ShoppingListItem>(`${itemEndpoint(listUuid, itemUuid)}/checked`, {
    method: 'PUT',
    body: { checked },
  });
