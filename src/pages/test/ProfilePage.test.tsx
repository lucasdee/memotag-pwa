import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import ProfilePage from '../ProfilePage';
import { AuthContext, type AuthContextValue } from '../../auth/AuthContext';
import { testUser } from '../../test/handlers';
import { createTestQueryClient } from '../../test/renderWithProviders';
import type { User } from '../../api/types';
import { ThemePreferenceProvider } from '../../theme/ThemePreferenceProvider';
import { THEME_PREFERENCE_KEY } from '../../theme/themePreference';

const renderProfile = (user: User | null) => {
  const deleteAccount = vi.fn(async () => {});
  const value: AuthContextValue = {
    status: user ? 'authenticated' : 'anonymous',
    user,
    login: async () => {},
    register: async () => {},
    logout: async () => {},
    deleteAccount,
  };
  const result = render(
    <ThemePreferenceProvider>
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter>
          <AuthContext.Provider value={value}>
            <ProfilePage />
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemePreferenceProvider>,
  );
  return { ...result, user: userEvent.setup(), deleteAccount };
};

/** The value shown under a label of the details list. */
const valueOf = (label: string) => screen.getByText(label).nextElementSibling;

describe('ProfilePage', () => {
  it("shows the user's account details", () => {
    renderProfile(testUser);

    expect(screen.getByRole('heading', { name: 'Alice Liddell' })).toBeInTheDocument();
    expect(screen.getByText('@alice')).toBeInTheDocument();
    expect(valueOf('Email')).toHaveTextContent('alice@example.com');
    expect(valueOf('Role')).toHaveTextContent('USER');
    expect(valueOf('Member since')).toHaveTextContent('2026');
    expect(valueOf('User ID')).toHaveTextContent(testUser.uuid);
  });

  it('links to the user’s memos', () => {
    renderProfile(testUser);

    expect(screen.getByRole('link', { name: 'My memos' })).toHaveAttribute('href', '/memos');
  });

  it('picks the theme, starting from the system theme, and remembers it', async () => {
    const { user } = renderProfile(testUser);
    const themes = screen.getByRole('group', { name: 'Theme' });
    const pressed = () =>
      within(themes)
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent);

    expect(
      within(themes)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['System', 'Light', 'Dark', 'Extra dark']);
    expect(pressed()).toEqual(['System']);

    await user.click(within(themes).getByRole('button', { name: 'Extra dark' }));
    expect(pressed()).toEqual(['Extra dark']);
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('extraDark');

    // Clicking the current theme again keeps it.
    await user.click(within(themes).getByRole('button', { name: 'Extra dark' }));
    expect(pressed()).toEqual(['Extra dark']);
  });

  it('opens the delete account dialog, which Cancel closes', async () => {
    const { user, deleteAccount } = renderProfile(testUser);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete account' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete your account?' })).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('uses the username when there is no display name', () => {
    renderProfile({ ...testUser, displayName: null, username: 'bob' });

    expect(screen.getByRole('heading', { name: 'bob' })).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('renders nothing without a user', () => {
    const { container } = renderProfile(null);

    expect(container).toBeEmptyDOMElement();
  });
});
