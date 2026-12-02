import { useCallback, useContext, useEffect, useRef } from 'react';
import { useBeforeUnload, useBlocker, type BlockerFunction } from 'react-router';
import { UnsavedChangesContext } from './unsavedChangesContext';

/**
 * Holds the user on a page with unsaved changes. While `dirty`, leaving for another page
 * (a link, navigate(), or the browser's Back and Forward) is blocked until the user
 * answers the dialog that `dialog` drives (pass it to UnsavedChangesDialog); reloading or
 * closing the tab gets the browser's own prompt, and Log out in the app bar asks too.
 * Call `allowNavigation` just before a navigation that follows a save or delete, so it
 * isn't blocked.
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

  const reportDirty = useContext(UnsavedChangesContext);
  useEffect(() => {
    reportDirty(dirty);
    return () => reportDirty(false);
  }, [dirty, reportDirty]);

  const allowNavigation = useCallback(() => {
    allowed.current = true;
  }, []);

  const dialog = {
    open: blocker.state === 'blocked',
    onKeepEditing: () => {
      if (blocker.state === 'blocked') blocker.reset();
    },
    onDiscard: () => {
      if (blocker.state === 'blocked') blocker.proceed();
    },
  };

  return { allowNavigation, dialog };
};
