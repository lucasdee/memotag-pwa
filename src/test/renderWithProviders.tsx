import type { ReactElement, ReactNode } from 'react';
import { expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, useLocation, type InitialEntry } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../auth/AuthProvider';
import { AuthContext, type AuthContextValue } from '../auth/AuthContext';
import { ThemePreferenceProvider } from '../theme/ThemePreferenceProvider';

export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

/** A `wrapper` for renderHook that gives the hook React Query, with this client. */
export const queryClientWrapper = (queryClient: QueryClient) => {
  const QueryClientWrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return QueryClientWrapper;
};

/** Shows the current location, so tests can check where navigation went. */
const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid='location'>{location.pathname + location.search}</output>;
};

/** The current path and query, as the LocationProbe of renderWithProviders shows them. */
export const currentLocation = () => screen.getByTestId('location');

/** Waits until no dialog is open (MUI animates closing). */
export const waitForNoDialog = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

type Options = {
  /** Where the router starts: a URL, or a location with state. */
  route?: InitialEntry;
  queryClient?: QueryClient;
  /** Leave out the AuthProvider, for components that don't need it. */
  withoutAuth?: boolean;
  /** A fixed auth state instead of the AuthProvider, to show a page in exactly that state. */
  auth?: AuthContextValue;
};

/**
 * Renders `ui` with everything the app provides in main.tsx (the theme, React Query, a
 * data router and the AuthProvider), plus a LocationProbe. Returns a user-event instance too.
 */
export const renderWithProviders = (ui: ReactElement, options: Options = {}) => {
  const { route = '/', queryClient = createTestQueryClient(), withoutAuth = false, auth } = options;
  const content: ReactNode = auth ? (
    <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
  ) : withoutAuth ? (
    ui
  ) : (
    <AuthProvider>{ui}</AuthProvider>
  );
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            {content}
            <LocationProbe />
          </>
        ),
      },
    ],
    { initialEntries: [route] },
  );
  const user = userEvent.setup();
  const result = render(
    <ThemePreferenceProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemePreferenceProvider>,
  );
  return { ...result, user, queryClient };
};
