/** The app's address of a memo's page, which shows it read-only. */
export const memoPath = (memoUuid: string) => `/memos/${encodeURIComponent(memoUuid)}`;

/** The app's address of a memo's editor. */
export const memoEditPath = (memoUuid: string) => `${memoPath(memoUuid)}/edit`;
