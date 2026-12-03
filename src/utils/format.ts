import type { Memo, UserSummary } from '../api/types';

/** A date from the API (ISO string) in the user's locale, e.g. "26 November 2026". */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** A date and time (ISO string) in the user's locale, e.g. "26 November 2026 at 14:05". */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });

/** How another user is shown: "Display Name (@username)", or "@username". */
export const userLabel = (user: UserSummary) =>
  user.displayName ? `${user.displayName} (@${user.username})` : `@${user.username}`;

/** How a memo's author is shown, like `userLabel`. */
export const authorLabel = (memo: Memo) =>
  userLabel({
    uuid: memo.authorUuid,
    username: memo.authorUsername,
    displayName: memo.authorDisplayName,
  });
