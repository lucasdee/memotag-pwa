/** The app's address of a memo's page, which shows it read-only. */
export const memoPath = (memoUuid: string) => `/memos/${encodeURIComponent(memoUuid)}`;

/** The app's address of a memo's editor. */
export const memoEditPath = (memoUuid: string) => `${memoPath(memoUuid)}/edit`;

/** The app's address of a shopping list's page. */
export const listPath = (listUuid: string) => `/shopping-lists/${encodeURIComponent(listUuid)}`;

/** The app's address of a shopping list's editor (its title, description and tags). */
export const listEditPath = (listUuid: string) => `${listPath(listUuid)}/edit`;
