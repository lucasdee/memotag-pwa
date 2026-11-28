import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import HomePage from '../HomePage';
import { AuthContext, type AuthContextValue, type SignOutReason } from '../../auth/AuthContext';
import { renderWithProviders } from '../../test/renderWithProviders';

const renderHome = (signedOutBy?: SignOutReason) => {
  const value: AuthContextValue = {
    status: 'anonymous',
    user: null,
    signedOutBy,
    login: async () => {},
    register: async () => {},
    logout: async () => {},
    deleteAccount: async () => {},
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

    expect(screen.getByRole('heading', { name: 'insane-react-pwa' })).toBeInTheDocument();
    expect(screen.getByText(/store & share notes/i)).toBeInTheDocument();
  });

  it.each([
    ['Log in', '/login'],
    ['Register', '/register'],
  ])('the %s button goes to %s', async (name, path) => {
    const { user } = renderHome();

    await user.click(screen.getByRole('link', { name }));

    expect(screen.getByTestId('location')).toHaveTextContent(path);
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
