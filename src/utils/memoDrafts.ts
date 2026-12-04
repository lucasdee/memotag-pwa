import type { MemoValues } from './validation';

/**
 * Unsaved memo changes kept on this device (in localStorage) while the memo form has them,
 * so the form can offer them again after a reload, a closed tab or an expired session.
 * Each user's drafts are kept apart, one per memo plus one for a new memo. The form removes
 * a draft when its changes are saved, discarded or undone, and all of a user's drafts are
 * removed when they log out or delete their account.
 */
export type MemoDraft = {
  /** What the form held. */
  values: MemoValues;
  /** What the form started from, to tell whether the memo changed since. */
  base: MemoValues;
  /**
   * The memo's version the changes were made to, sent with the save so the API refuses it
   * if the memo changed since. Missing for a new memo, and in drafts kept before memos had
   * versions.
   */
  baseVersion?: number;
  /** When the draft was kept, as an ISO date. */
  savedAt: string;
};

const PREFIX = 'memoDraft:';

/** `memoUuid` null for the new-memo form. */
const draftKey = (userUuid: string, memoUuid: string | null) =>
  `${PREFIX}${userUuid}:${memoUuid ?? 'new'}`;

const isMemoValues = (value: unknown): value is MemoValues => {
  const v = value as MemoValues | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.title === 'string' &&
    typeof v.content === 'string' &&
    Array.isArray(v.tags) &&
    v.tags.every((tag) => typeof tag === 'string')
  );
};

const isMemoDraft = (value: unknown): value is MemoDraft => {
  const v = value as MemoDraft | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    isMemoValues(v.values) &&
    isMemoValues(v.base) &&
    (v.baseVersion === undefined || typeof v.baseVersion === 'number') &&
    typeof v.savedAt === 'string'
  );
};

// Storage can be blocked (privacy settings) or full: then drafts just aren't kept.

export const saveMemoDraft = (userUuid: string, memoUuid: string | null, draft: MemoDraft) => {
  try {
    localStorage.setItem(draftKey(userUuid, memoUuid), JSON.stringify(draft));
  } catch {
    // Not kept, as above.
  }
};

/** The kept draft, or null when there is none or it can't be read. */
export const readMemoDraft = (userUuid: string, memoUuid: string | null): MemoDraft | null => {
  try {
    const stored = localStorage.getItem(draftKey(userUuid, memoUuid));
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    return isMemoDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const removeMemoDraft = (userUuid: string, memoUuid: string | null) => {
  try {
    localStorage.removeItem(draftKey(userUuid, memoUuid));
  } catch {
    // Nothing kept to remove.
  }
};

/** Removes all of a user's drafts, when they log out or delete their account. */
export const removeMemoDrafts = (userUuid: string) => {
  try {
    const prefix = `${PREFIX}${userUuid}:`;
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix));
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing kept to remove.
  }
};
