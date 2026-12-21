import { authFetch } from './session';
import type {
  DeleteAccountRequest,
  Overview,
  Role,
  User,
  UserRoleUpdateRequest,
  UserRolesQuery,
  UserSearchQuery,
  UserSummary,
  UserUpdateRequest,
  UserWithRole,
} from './types';

export const getMe = () => authFetch<User>('/users/me');

/** How many memos and shopping lists the signed-in user has, and the 5 of each changed last. */
export const getOverview = () => authFetch<Overview>('/users/me/overview');

/** Changes the signed-in user's display name or default currency, and returns them. */
export const updateMe = (changes: UserUpdateRequest) =>
  authFetch<User>('/users/me', { method: 'PATCH', body: changes });

/** Other users, ordered by username, optionally filtered by username or display name. */
export const searchUsers = (query: UserSearchQuery = {}, signal?: AbortSignal) =>
  authFetch<UserSummary[]>('/users', { query, signal });

/**
 * Users with their global roles, ordered by username: the MODs and ADMINs, or with `search`
 * anyone matching. Only admins may list them: anyone else gets a 403.
 */
export const listUserRoles = (query: UserRolesQuery = {}, signal?: AbortSignal) =>
  authFetch<UserWithRole[]>('/users/roles', { query, signal });

/** Gives a user another global role (admins only). The last admin's is refused with a 409. */
export const setUserRole = (userUuid: string, role: Role) =>
  authFetch<UserWithRole>(`/users/${userUuid}/role`, {
    method: 'PUT',
    body: { role } satisfies UserRoleUpdateRequest,
  });

/**
 * Deletes the signed-in user's account after checking their password, with the memos
 * they wrote and every assignment they made or have. A wrong password is a 403.
 */
export const deleteMe = (password: string) =>
  authFetch<void>('/users/me', {
    method: 'DELETE',
    body: { password } satisfies DeleteAccountRequest,
  });
