import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import HomePage from '../HomePage';
import { AuthContext, type AuthContextValue, type SignOutReason } from '../../auth/AuthContext';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { api, mockApi } from '../../test/handlers';

const renderHome = (signedOutBy?: SignOutReason) => {
  const value: AuthContextValue = {
    status: 'anonymous',
    user: null,
    signedOutBy,
    login: async () => {},
    register: async () => {},
    verifyEmail: async () => {},
    resendVerificationCode: async () => {},
    logout: async () => {},
    deleteAccount: async () => {},
    changePassword: async () => {},
    refreshUser: async () => {},
    updateProfile: async () => {},
  };
  return renderWithProviders(
    <AuthContext.Provider value={value}>
      <HomePage />
    </AuthContext.Provider>,
    { withoutAuth: true },
  );
};

describe('HomePage', () => {
  it('shows the app name and what it is for', () => {
    renderHome();

    expect(screen.getByRole('heading', { name: 'Memotag' })).toBeInTheDocument();
    expect(screen.getByText(/write memos in markdown/i)).toBeInTheDocument();
  });

  it.each([
    ['Log in', '/login'],
    ['Register', '/register'],
  ])('the %s button goes to %s', async (name, path) => {
    const { user } = renderHome();

    await user.click(screen.getByRole('link', { name }));

    expect(currentLocation()).toHaveTextContent(path);
  });

  it('greys out Register, saying why, while registration is turned off', async () => {
    mockApi.settings = { ...mockApi.settings, registrationEnabled: false };
    renderHome();

    expect(await screen.findByText('Registration is turned off.')).toBeVisible();
    const register = screen.getByRole('link', { name: 'Register' });
    expect(register).toHaveAttribute('aria-disabled', 'true');
    expect(register).toHaveAccessibleDescription('Registration is turned off.');
    expect(screen.getByRole('link', { name: 'Log in' })).not.toHaveAttribute('aria-disabled');
  });

  it('offers Register when the settings cannot be loaded: the API decides', async () => {
    let answered = false;
    server.use(
      http.get(api('/settings'), () => {
        answered = true;
        return HttpResponse.json({ message: 'Down' }, { status: 503 });
      }),
    );
    renderHome();

    await expect.poll(() => answered).toBe(true);
    expect(screen.getByRole('link', { name: 'Register' })).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText('Registration is turned off.')).not.toBeInTheDocument();
  });

  it('says so after the account was deleted', () => {
    renderHome('deleted');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your account and your memos have been deleted.',
    );
  });

  it.each([[undefined], ['logout' as const], ['expired' as const]])(
    'shows no notice when signed out by %s',
    (reason) => {
      renderHome(reason);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );
});
