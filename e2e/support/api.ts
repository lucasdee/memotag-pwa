import type { APIRequestContext } from '@playwright/test';
import type { AuthResponse, RegisterRequest } from '../../src/api/types';
import type { TestUser } from './users';

/** Base URL of insane-node-rest-api, without a trailing slash. */
export const API_URL = (process.env.E2E_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

/** Thrown when the API answers a setup or cleanup call with an unexpected status. */
const failed = async (what: string, response: Awaited<ReturnType<APIRequestContext['get']>>) =>
  new Error(`${what}: ${response.status()} ${await response.text()}`);

/** Registers the user through the API. */
export const register = async (request: APIRequestContext, user: TestUser) => {
  const data: RegisterRequest = {
    username: user.username,
    email: user.email,
    password: user.password,
    displayName: user.displayName ?? undefined,
  };
  const response = await request.post(`${API_URL}/auth/register`, { data });
  if (!response.ok()) throw await failed(`Registering ${user.username}`, response);
};

/**
 * Logs the user in. With a browser context's `request`, the refresh-token cookie lands in
 * that context, so the app restores the session when a page in it loads. Returns null
 * when the API rejects the credentials (for example because the user is gone).
 */
export const login = async (
  request: APIRequestContext,
  user: TestUser,
): Promise<AuthResponse | null> => {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { username: user.username, password: user.password },
  });
  if (response.status() === 401) return null;
  if (!response.ok()) throw await failed(`Logging in ${user.username}`, response);
  return (await response.json()) as AuthResponse;
};

/** Deletes the user's account. Returns false if it was already gone. */
export const deleteAccount = async (request: APIRequestContext, user: TestUser) => {
  const auth = await login(request, user);
  if (!auth) return false;
  const response = await request.delete(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${auth.accessToken}` },
    data: { password: user.password },
  });
  if (response.status() === 404) return false;
  if (!response.ok()) throw await failed(`Deleting ${user.username}`, response);
  return true;
};
