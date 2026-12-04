import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './api/errors';

/** Retries a failed query twice, except for client errors (4xx), which a retry won't fix. */
export const shouldRetry = (failureCount: number, error: unknown): boolean => {
  if (failureCount >= 2) return false;
  return !(isApiError(error) && error.status >= 400 && error.status < 500);
};

/**
 * Mutations run even while the browser is offline, so they fail at once with a network
 * error ("Cannot reach the server") that the form shows. React Query's default would pause
 * them until the connection is back and then send the values from when Save was pressed,
 * after which the form navigates away and drops whatever was typed in the meantime.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000 },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
