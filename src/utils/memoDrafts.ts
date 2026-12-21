import type { MemoValues } from './validation';
import { readStored, removeStored, removeStoredWithPrefix, writeStored } from './storage';

/**
 * Unsaved memo changes kept on this device (in localStorage) while the memo form has them,
 * so the form can offer them again after a reload, a closed tab or an expired session.
 * Each user's drafts are kept apart, one per memo plus one for a new memo. Shopping lists keep
 * theirs the same way, under their own prefix (`listDrafts`). The form removes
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
const LIST_PREFIX = 'listDraft:';

/** `uuid` null for the form of a new memo or list. */
const draftKey = (prefix: string, userUuid: string, uuid: string | null) =>
  `${prefix}${userUuid}:${uuid ?? 'new'}`;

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

/**
 * Location state that opens the new-memo form with these values, titled as they are: a copy of
 * another memo, or what another app shared.
 */
export type CopyState = { copyOf: MemoValues };

/**
 * The memo values the new-memo form was opened with, or null. History state outlives the build that wrote
 * it (a reload after an update), so it is checked rather than trusted.
 */
export const copiedValues = (state: unknown): MemoValues | null => {
  const copyOf = (state as Partial<CopyState> | null)?.copyOf;
  return isMemoValues(copyOf) ? copyOf : null;
};

/** Keeps, reads and removes drafts under a prefix: one per kind of item. */
const draftsUnder = (prefix: string) => ({
  save: (userUuid: string, uuid: string | null, draft: MemoDraft) =>
    writeStored(draftKey(prefix, userUuid, uuid), JSON.stringify(draft)),
  read: (userUuid: string, uuid: string | null) =>
    readDraft(readStored(draftKey(prefix, userUuid, uuid))),
  remove: (userUuid: string, uuid: string | null) => removeStored(draftKey(prefix, userUuid, uuid)),
});

/** A kept draft as stored, or null when there is none or it can't be read. */
const readDraft = (stored: string | null): MemoDraft | null => {
  if (stored === null) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    return isMemoDraft(parsed) ? parsed : null;
  } catch {
    // Not JSON: cut short, or written by something else.
    return null;
  }
};

const memoDrafts = draftsUnder(PREFIX);

export const saveMemoDraft = memoDrafts.save;

/** The kept draft, or null when there is none or it can't be read. */
export const readMemoDraft = memoDrafts.read;

export const removeMemoDraft = memoDrafts.remove;

/** Shopping lists' drafts: a list's title, description (as `content`) and tags. */
export const listDrafts = draftsUnder(LIST_PREFIX);

/** Removes all of a user's drafts, of memos and lists, when they log out or delete their account. */
export const removeUserDrafts = (userUuid: string) => {
  removeStoredWithPrefix(`${PREFIX}${userUuid}:`);
  removeStoredWithPrefix(`${LIST_PREFIX}${userUuid}:`);
};
