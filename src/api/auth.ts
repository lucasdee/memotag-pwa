import { apiFetch } from './client';
import { authFetch, storeTokens } from './session';
import { tokenStore } from './tokenStore';
import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResendVerificationRequest,
  User,
  VerifyEmailRequest,
} from './types';

/**
 * Creates an account. It does not sign in: call `login` afterwards, which answers 403
 * `EMAIL_NOT_VERIFIED` while an admin requires the email address to be confirmed first.
 */
export const register = (body: RegisterRequest) =>
  apiFetch<User>('/auth/register', { method: 'POST', body });

/** Signs in: stores the access token; the API sets the refresh-token cookie. */
export const login = async (body: LoginRequest): Promise<void> => {
  storeTokens(await apiFetch<AuthResponse>('/auth/login', { method: 'POST', body }));
};

/** Confirms the email address with the emailed code and signs in, like `login`. */
export const verifyEmail = async (body: VerifyEmailRequest): Promise<void> => {
  storeTokens(await apiFetch<AuthResponse>('/auth/verify-email', { method: 'POST', body }));
};

/** Has the API email a new code, unless it sent one less than a minute ago. */
export const resendVerificationCode = (body: ResendVerificationRequest) =>
  apiFetch<void>('/auth/verify-email/resend', { method: 'POST', body });

/**
 * Changes the signed-in user's password. Unless `signOutOtherDevices` is false, the API signs out
 * every other device; this one stays signed in, as its refresh cookie goes with the request (the
 * endpoint is under the cookie's path, /auth). A wrong current password is a 403, which
 * `authFetch` doesn't retry.
 */
export const changePassword = (body: ChangePasswordRequest) =>
  authFetch<void>('/auth/password', { method: 'PUT', body });

/** Revokes the session's refresh token. The access token is forgotten even if this fails. */
export const logout = async (): Promise<void> => {
  try {
    await apiFetch<void>('/auth/logout', { method: 'POST' });
  } finally {
    tokenStore.clear();
  }
};
