import { createContext } from 'react';
import type {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  User,
  UserUpdateRequest,
} from '../api/types';

/** `loading` until the app knows whether the refresh-token cookie holds a session. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

/**
 * Why a signed-in user became anonymous: they logged out, their session ended, or they
 * deleted their account.
 */
export type SignOutReason = 'logout' | 'expired' | 'deleted';

export type AuthContextValue = {
  status: AuthStatus;
  /** The signed-in user, while `status` is `authenticated`. */
  user: User | null;
  /** Set when the user was signed in during this visit and no longer is. */
  signedOutBy?: SignOutReason;
  /**
   * Signs in. Rejects with a 403 `EMAIL_NOT_VERIFIED` while the account's email address isn't
   * confirmed: then `verifyEmail` signs in.
   */
  login: (credentials: LoginRequest) => Promise<void>;
  /**
   * Creates the account, with the email in the app's language, then signs in with it. While an
   * admin requires email addresses to be confirmed, signing in rejects like `login`.
   */
  register: (data: RegisterRequest) => Promise<void>;
  /** Confirms the email address with the code emailed to it, and signs in. */
  verifyEmail: (credentials: LoginRequest, code: string) => Promise<void>;
  /** Has a new code emailed, in the app's language. */
  resendVerificationCode: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  /**
   * Deletes the account after checking `password`, then signs out. Rejects, and stays
   * signed in, if the API refuses, e.g. with a 403 for a wrong password.
   */
  deleteAccount: (password: string) => Promise<void>;
  /**
   * Changes the password after the API checks the current one, which then emails the account
   * about it, in the app's language. This device stays signed in; unless `signOutOtherDevices` is
   * false, every other one is signed out. Rejects with a 403 for a wrong current password, or a
   * 422 for a new one the API refuses.
   */
  changePassword: (request: ChangePasswordRequest) => Promise<void>;
  /**
   * Reads the signed-in user again, e.g. after their global role changed. Keeps them as they
   * were if that fails.
   */
  refreshUser: () => Promise<void>;
  /** Changes the signed-in user's display name or default currency, and keeps the result. */
  updateProfile: (changes: UserUpdateRequest) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
