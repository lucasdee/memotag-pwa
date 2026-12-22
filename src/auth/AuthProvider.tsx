import { useCallback, useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as authApi from '../api/auth';
import { onSessionExpired, refreshSession } from '../api/session';
import { tokenStore } from '../api/tokenStore';
import { deleteMe, getMe, updateMe } from '../api/users';
import type { LoginRequest, RegisterRequest, User, UserUpdateRequest } from '../api/types';
import { currentLanguage } from '../i18n/i18n';
import { removeUserDrafts } from '../utils/memoDrafts';
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
  type SignOutReason,
} from './AuthContext';

type State = { status: AuthStatus; user: User | null; signedOutBy?: SignOutReason };

const ANONYMOUS: State = { status: 'anonymous', user: null };

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ status: 'loading', user: null });

  // A reload loses the in-memory access token: get a new one from the cookie.
  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        await refreshSession();
        const user = await getMe();
        if (active) setState({ status: 'authenticated', user });
      } catch {
        if (active) setState(ANONYMOUS);
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const signOutLocally = useCallback(
    (signedOutBy: SignOutReason) => {
      queryClient.clear();
      setState({ ...ANONYMOUS, signedOutBy });
    },
    [queryClient],
  );

  useEffect(() => onSessionExpired(() => signOutLocally('expired')), [signOutLocally]);

  const signIn = useCallback(async () => {
    const user = await getMe();
    setState({ status: 'authenticated', user });
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest) => {
      await authApi.login(credentials);
      await signIn();
    },
    [signIn],
  );

  // Signing in right after registering also tells whether the address must be confirmed first:
  // the login's 403 says so, whatever the admin's switch was when the settings were loaded.
  const register = useCallback(
    async (data: RegisterRequest) => {
      await authApi.register({ ...data, language: currentLanguage() });
      await login({ username: data.username, password: data.password });
    },
    [login],
  );

  const verifyEmail = useCallback(
    async (credentials: LoginRequest, code: string) => {
      await authApi.verifyEmail({ ...credentials, code });
      await signIn();
    },
    [signIn],
  );

  const resendVerificationCode = useCallback(
    (credentials: LoginRequest) =>
      authApi.resendVerificationCode({ ...credentials, language: currentLanguage() }),
    [],
  );

  const userUuid = state.user?.uuid;

  // Drafts are only for coming back to after a reload, a closed tab or an expired session;
  // leaving on purpose removes them from this device.
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Already signed out on the server, or unreachable: sign out here anyway.
    }
    if (userUuid) removeUserDrafts(userUuid);
    signOutLocally('logout');
  }, [signOutLocally, userUuid]);

  const deleteAccount = useCallback(
    async (password: string) => {
      await deleteMe(password);
      // The API deleted the sessions too; the access token no longer finds the account.
      tokenStore.clear();
      if (userUuid) removeUserDrafts(userUuid);
      signOutLocally('deleted');
    },
    [signOutLocally, userUuid],
  );

  const refreshUser = useCallback(async () => {
    try {
      const user = await getMe();
      // Signed out meanwhile: stays signed out.
      setState((current) => (current.status === 'authenticated' ? { ...current, user } : current));
    } catch {
      // The API checks the role on every request anyway, so the old user only costs a 403.
    }
  }, []);

  const updateProfile = useCallback(async (changes: UserUpdateRequest) => {
    const user = await updateMe(changes);
    setState((current) => (current.status === 'authenticated' ? { ...current, user } : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login,
      register,
      verifyEmail,
      resendVerificationCode,
      logout,
      deleteAccount,
      // Nothing to keep: the session's tokens and the user stay as they are.
      changePassword: (request) =>
        authApi.changePassword({ ...request, language: currentLanguage() }),
      refreshUser,
      updateProfile,
    }),
    [
      state,
      login,
      register,
      verifyEmail,
      resendVerificationCode,
      logout,
      deleteAccount,
      refreshUser,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
