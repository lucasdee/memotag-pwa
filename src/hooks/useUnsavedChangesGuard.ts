import { useCallback, useRef } from 'react';
import { useBeforeUnload, useBlocker, type BlockerFunction } from 'react-router';

/**
 * Holds the user on a page with unsaved changes. While `dirty`, leaving for another page
 * (a link, navigate(), or the browser's Back and Forward) is blocked until the blocker is
 * proceeded or reset (see UnsavedChangesDialog); reloading or closing the tab gets the
 * browser's own prompt. Call `allowNavigation` just before a navigation that follows a
 * save or delete, so it isn't blocked.
 */
export const useUnsavedChangesGuard = (dirty: boolean) => {
  // A ref, so a navigate() in the same tick as allowNavigation() already sees it.
  const allowed = useRef(false);

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname,
    [dirty],
  );
  const blocker = useBlocker(shouldBlock);

  useBeforeUnload(
    useCallback(
      (event: BeforeUnloadEvent) => {
        if (dirty && !allowed.current) event.preventDefault();
      },
      [dirty],
    ),
  );

  const allowNavigation = useCallback(() => {
    allowed.current = true;
  }, []);

  return { blocker, allowNavigation };
};
