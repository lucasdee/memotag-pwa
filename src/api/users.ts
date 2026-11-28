import { authFetch } from './session';
import type { DeleteAccountRequest, User, UserSearchQuery, UserSummary } from './types';

export const getMe = () => authFetch<User>('/users/me');

/** Other users, ordered by username, optionally filtered by username or display name. */
export const searchUsers = (query: UserSearchQuery = {}, signal?: AbortSignal) =>
  authFetch<UserSummary[]>('/users', { query, signal });

/**
 * Deletes the signed-in user's account after checking their password, with the memos
 * they wrote and every assignment they made or have. A wrong password is a 403.
 */
export const deleteMe = (password: string) =>
  authFetch<void>('/users/me', {
    method: 'DELETE',
    body: { password } satisfies DeleteAccountRequest,
  });
