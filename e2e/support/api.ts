import type { APIRequestContext } from '@playwright/test';
import type {
  AuthResponse,
  CategoryIcon,
  Memo,
  MemoCreateRequest,
  MemoUpdateRequest,
  Product,
  ProductCreateRequest,
  RegisterRequest,
  Role,
  ShoppingCategory,
  ShoppingList,
  ShoppingListCreateRequest,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
  SystemSettings,
  SystemSettingsUpdateRequest,
  User,
} from '../../src/api/types';
import type { RegisteredUser, TestUser } from './users';

/** Where Playwright runs the app's dev server (playwright.config.ts). */
export const APP_URL = 'http://localhost:5173';

/** Base URL of memotag-api, without a trailing slash. */
export const API_URL = (process.env.E2E_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

/**
 * Sent with every call here. Node closes a kept-alive connection after 5 idle seconds, and a
 * request that goes out on it just then fails with ECONNRESET: browsers retry those, but
 * Playwright's API client doesn't. A test's setup and its cleanup are often that far apart.
 */
const NEW_CONNECTION = { Connection: 'close' };

/** Thrown when the API answers a setup or cleanup call with an unexpected status. */
const failed = async (what: string, response: Awaited<ReturnType<APIRequestContext['get']>>) =>
  new Error(`${what}: ${response.status()} ${await response.text()}`);

/** Registers the user through the API. */
export const register = async (request: APIRequestContext, user: TestUser): Promise<User> => {
  const data: RegisterRequest = {
    username: user.username,
    email: user.email,
    password: user.password,
    displayName: user.displayName ?? undefined,
  };
  const response = await request.post(`${API_URL}/auth/register`, {
    headers: NEW_CONNECTION,
    data,
  });
  if (!response.ok()) throw await failed(`Registering ${user.username}`, response);
  return (await response.json()) as User;
};

/** The system settings, which the API returns without a token. */
export const getSettings = async (request: APIRequestContext): Promise<SystemSettings> => {
  const response = await request.get(`${API_URL}/settings`, { headers: NEW_CONNECTION });
  if (!response.ok()) throw await failed('Reading the settings', response);
  return (await response.json()) as SystemSettings;
};

/**
 * Logs the user in. With a browser context's `request`, the refresh-token cookie lands in
 * that context, so the app restores the session when a page in it loads. Returns null
 * when the API rejects the credentials (for example because the user is gone), or the account
 * still waits for the code that confirms its email address (403, the only one login answers).
 */
export const login = async (
  request: APIRequestContext,
  user: TestUser,
): Promise<AuthResponse | null> => {
  const response = await request.post(`${API_URL}/auth/login`, {
    headers: NEW_CONNECTION,
    data: { username: user.username, password: user.password },
  });
  if (response.status() === 401 || response.status() === 403) return null;
  if (!response.ok()) throw await failed(`Logging in ${user.username}`, response);
  return (await response.json()) as AuthResponse;
};

/** Deletes the user's account. Returns false if it was already gone. */
export const deleteAccount = async (request: APIRequestContext, user: TestUser) => {
  const auth = await login(request, user);
  if (!auth) return false;
  const response = await request.delete(`${API_URL}/users/me`, {
    headers: { ...NEW_CONNECTION, Authorization: `Bearer ${auth.accessToken}` },
    data: { password: user.password },
  });
  if (response.status() === 404) return false;
  if (!response.ok()) throw await failed(`Deleting ${user.username}`, response);
  return true;
};

/**
 * Changes the user's password from `user.password` to `newPassword`, keeping their other logins.
 * Returns false if `user.password` doesn't log in, such as when the change a test would undo
 * never happened.
 */
export const changePassword = async (
  request: APIRequestContext,
  user: TestUser,
  newPassword: string,
) => {
  const auth = await login(request, user);
  if (!auth) return false;
  const response = await request.put(`${API_URL}/auth/password`, {
    headers: { ...NEW_CONNECTION, Authorization: `Bearer ${auth.accessToken}` },
    data: { currentPassword: user.password, newPassword, signOutOtherDevices: false },
  });
  if (!response.ok()) throw await failed(`Changing the password of ${user.username}`, response);
  return true;
};

/**
 * Calls the API as the user, to set up what a test needs but doesn't test, such as memos
 * that already exist. Logs in once.
 */
export const apiAs = async (request: APIRequestContext, user: TestUser) => {
  const auth = await login(request, user);
  if (!auth) throw new Error(`Could not log in ${user.username}`);
  const headers = { ...NEW_CONNECTION, Authorization: `Bearer ${auth.accessToken}` };

  const post = async <T>(path: string, data: unknown, what: string): Promise<T> => {
    const response = await request.post(`${API_URL}${path}`, { headers, data });
    if (!response.ok()) throw await failed(what, response);
    return (await response.json()) as T;
  };

  return {
    /** Creates a memo; the user is its author. */
    createMemo: (memo: MemoCreateRequest) =>
      post<Memo>('/memos/create', memo, `Creating "${memo.title}"`),
    /** Edits the memo, as someone else would while a test has it open. */
    updateMemo: async (memo: Memo, changes: MemoUpdateRequest) => {
      const response = await request.patch(`${API_URL}/memos/${memo.uuid}`, {
        headers,
        data: changes,
      });
      if (!response.ok()) throw await failed(`Editing "${memo.title}"`, response);
      return (await response.json()) as Memo;
    },
    /** Removes a user's assignment to the memo, e.g. before assigning them another role. */
    removeAssignment: async (memo: Memo, assignee: RegisteredUser) => {
      const response = await request.delete(
        `${API_URL}/memos/${memo.uuid}/assignments/${assignee.uuid}`,
        { headers },
      );
      if (!response.ok()) {
        throw await failed(`Removing ${assignee.username} from "${memo.title}"`, response);
      }
    },
    /** Changes the system settings; the user must be an admin (see `setGlobalRole`). */
    updateSettings: async (changes: SystemSettingsUpdateRequest) => {
      const response = await request.patch(`${API_URL}/settings`, { headers, data: changes });
      if (!response.ok()) throw await failed('Changing the settings', response);
      return (await response.json()) as SystemSettings;
    },
    /** Adds a shopping category, with an icon if given; the user must be a global MOD or ADMIN. */
    createCategory: (name: string, icon?: CategoryIcon) =>
      post<ShoppingCategory>(
        '/shopping-categories',
        { name, icon },
        `Adding the category "${name}"`,
      ),
    /** Every shopping category, in their order. */
    categories: async () => {
      const response = await request.get(`${API_URL}/shopping-categories`, { headers });
      if (!response.ok()) throw await failed('Listing the categories', response);
      return (await response.json()) as ShoppingCategory[];
    },
    /** The SYSTEM products whose name contains `search` (at most 50). */
    systemProducts: async (search: string) => {
      const response = await request.get(`${API_URL}/products`, {
        headers,
        params: { source: 'system', search, limit: 50 },
      });
      if (!response.ok()) throw await failed(`Searching the products for "${search}"`, response);
      return (await response.json()) as Product[];
    },
    /** Deletes a category or a product; the user must be a global MOD or ADMIN for SYSTEM ones. */
    deleteCatalogItem: async (path: `/shopping-categories/${string}` | `/products/${string}`) => {
      const response = await request.delete(`${API_URL}${path}`, { headers });
      // 404: the test deleted it itself.
      if (!response.ok() && response.status() !== 404) {
        throw await failed(`Deleting ${path}`, response);
      }
    },
    /** Adds a product: SYSTEM ones need a global MOD or ADMIN, CUSTOM ones are the user's own. */
    createProduct: (product: ProductCreateRequest) =>
      post<Product>('/products', product, `Adding the product "${product.name}"`),
    /** Creates a shopping list; the user is its author. */
    createList: (list: ShoppingListCreateRequest) =>
      post<ShoppingList>('/shopping-lists/create', list, `Creating the list "${list.title}"`),
    /** Adds an item to the shopping list; the user must be allowed to edit it. */
    addItem: (list: ShoppingList, item: ShoppingListItemCreateRequest) =>
      post<ShoppingListItem>(
        `/shopping-lists/${list.uuid}/items`,
        item,
        `Adding "${item.name}" to "${list.title}"`,
      ),
    /** Assigns the shopping list to another user with the role. */
    assignList: async (list: ShoppingList, assignee: RegisteredUser, role: Role) => {
      await post(
        '/shopping-lists/assign',
        { listUuid: list.uuid, userUuid: assignee.uuid, role },
        `Assigning the list "${list.title}" to ${assignee.username}`,
      );
    },
    /** Assigns the memo to another user with the role. */
    assign: async (memo: Memo, assignee: RegisteredUser, role: Role) => {
      await post(
        '/memos/assign',
        { memoUuid: memo.uuid, userUuid: assignee.uuid, role },
        `Assigning "${memo.title}" to ${assignee.username}`,
      );
    },
  };
};
