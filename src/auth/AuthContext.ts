import { createContext } from 'react';
import type { LoginRequest, RegisterRequest, User, UserUpdateRequest } from '../api/types';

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
  login: (credentials: LoginRequest) => Promise<void>;
  /** Creates the account, then signs in with it. */
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  /**
   * Deletes the account after checking `password`, then signs out. Rejects, and stays
   * signed in, if the API refuses, e.g. with a 403 for a wrong password.
   */
  deleteAccount: (password: string) => Promise<void>;
  /**
   * Reads the signed-in user again, e.g. after their global role changed. Keeps them as they
   * were if that fails.
   */
  refreshUser: () => Promise<void>;
  /** Changes the signed-in user's display name or default currency, and keeps the result. */
  updateProfile: (changes: UserUpdateRequest) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
