import type { Memo, UserSummary } from '../api/types';
import { currentLanguage } from '../i18n/i18n';
import { formattingLocale } from '../i18n/languagePreference';

/** The locale for dates: the app's language, as the user's browser writes it (see formattingLocale). */
const dateLocale = () => formattingLocale(currentLanguage(), navigator.languages);

/** A date from the API (ISO string) in the app's language, e.g. "26 November 2026". */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

/** A date and time (ISO string) in the app's language, e.g. "26 November 2026 at 14:05". */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), { dateStyle: 'long', timeStyle: 'short' });

/** How another user is shown: "Display Name (@username)", or "@username". */
export const userLabel = ({
  username,
  displayName,
}: Pick<UserSummary, 'username' | 'displayName'>) =>
  displayName ? `${displayName} (@${username})` : `@${username}`;

/** How a memo's author is shown, like `userLabel`. */
export const authorLabel = (memo: Memo) =>
  userLabel({ username: memo.authorUsername, displayName: memo.authorDisplayName });
