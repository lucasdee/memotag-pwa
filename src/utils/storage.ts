/*
 * What the app keeps on this device, in localStorage. Storage can be blocked (privacy settings)
 * or full: then nothing is kept, and the app works on without it. Every access goes through
 * these functions, which catch those errors.
 */

/** The stored value, or null when there is none or storage is blocked. */
export const readStored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** The stored value if it is one of `allowed`, else `fallback`. */
export const readChoice = <T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T => {
  const stored = readStored(key);
  return allowed.includes(stored as T) ? (stored as T) : fallback;
};

export const writeStored = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not kept.
  }
};

export const removeStored = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing kept to remove.
  }
};

/** Removes every stored value whose key starts with `prefix`. */
export const removeStoredWithPrefix = (prefix: string) => {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing kept to remove.
  }
};
