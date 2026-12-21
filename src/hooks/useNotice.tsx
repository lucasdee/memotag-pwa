import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Snackbar } from '@mui/material';

/** Location state another page can pass to show a message, e.g. after saving a memo. */
export type NoticeState = { notice?: string };

/**
 * Navigates to `path` with a message, which the page there shows with useNotice. With
 * `replace`, the current page leaves the history, so Back skips it.
 */
export const useNavigateWithNotice = () => {
  const navigate = useNavigate();
  return (path: string, notice: string, { replace = false } = {}) => {
    const state: NoticeState = { notice };
    navigate(path, { state, replace });
  };
};

/**
 * A short message in a Snackbar: one passed in the location state (see `NoticeState`),
 * or one the page shows with `showNotice`. Render `snackbar` once on the page.
 */
export const useNotice = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const stateNotice = (location.state as NoticeState | null)?.notice;
  const [notice, setNotice] = useState<string | null>(stateNotice ?? null);
  // Counts the messages shown. Keying the Snackbar by it gives each new message, even
  // one replacing a showing message or repeating it, its own full auto-hide time.
  const [noticeId, setNoticeId] = useState(0);
  const showNotice = (message: string) => {
    setNotice(message);
    setNoticeId((id) => id + 1);
  };

  // Take over a message passed in and drop it from the history entry right away, so it
  // doesn't come back on reload or Back. Done here, not when the message closes: a
  // navigation then could undo one the user started meanwhile, e.g. to "New memo".
  useEffect(() => {
    if (stateNotice) navigate(location.pathname, { replace: true, state: null });
  }, [stateNotice, location.pathname, navigate]);

  const closeNotice = (_event: unknown, reason?: string) => {
    // A click elsewhere shouldn't cut the message short; it still hides after a while.
    if (reason !== 'clickaway') setNotice(null);
  };

  const snackbar = (
    <Snackbar
      key={noticeId}
      open={notice !== null}
      message={notice}
      autoHideDuration={4000}
      onClose={closeNotice}
    />
  );

  return { showNotice, snackbar };
};
