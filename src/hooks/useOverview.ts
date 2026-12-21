import { useQuery } from '@tanstack/react-query';
import { getOverview } from '../api/users';

export const overviewKey = ['overview'] as const;

/**
 * How many memos and shopping lists the signed-in user has, and the 5 of each that changed last.
 * Stale at once, so every visit to the Welcome page refetches it, showing what it had meanwhile.
 * What other pages save therefore doesn't have to invalidate it, with two exceptions: changes to a
 * list's items, which may still be on their way to the API when the user comes here, and deleting
 * or leaving a memo or list, which drops it, so the page doesn't show what is gone.
 */
export const useOverviewQuery = () =>
  useQuery({ queryKey: overviewKey, queryFn: getOverview, staleTime: 0 });
