import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation, type InitialEntry } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../auth/AuthProvider';
import { ThemePreferenceProvider } from '../theme/ThemePreferenceProvider';

export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

/** Shows the current location, so tests can check where navigation went. */
export const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid='location'>{location.pathname + location.search}</output>;
};

type Options = {
  /** Where the router starts: a URL, or a location with state. */
  route?: InitialEntry;
  queryClient?: QueryClient;
  /** Leave out the AuthProvider, for components that don't need it. */
  withoutAuth?: boolean;
};

/**
 * Renders `ui` with everything the app provides in main.tsx (the theme, React Query, a
 * data router and the AuthProvider), plus a LocationProbe. Returns a user-event instance too.
 */
export const renderWithProviders = (ui: ReactElement, options: Options = {}) => {
  const { route = '/', queryClient = createTestQueryClient(), withoutAuth = false } = options;
  const content: ReactNode = withoutAuth ? ui : <AuthProvider>{ui}</AuthProvider>;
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
