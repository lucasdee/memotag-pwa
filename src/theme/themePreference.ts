import { readChoice, writeStored } from '../utils/storage';

/** The theme the user picked: a fixed one, or whatever the browser (system) prefers. */
export type ThemePreference = 'system' | 'light' | 'dark' | 'extraDark';

/** A theme the app can show: the preference with `system` resolved. */
export type ResolvedTheme = Exclude<ThemePreference, 'system'>;

const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark', 'extraDark'];

/**
 * Where the preference is kept, so the app opens in it on this device. index.html reads
 * it too, to paint the right background before the app loads.
 */
export const THEME_PREFERENCE_KEY = 'themePreference';

/** The stored preference, or `system` when there is none (or storage is blocked). */
export const readThemePreference = (): ThemePreference =>
  readChoice(THEME_PREFERENCE_KEY, THEME_PREFERENCES, 'system');

export const writeThemePreference = (preference: ThemePreference) =>
  writeStored(THEME_PREFERENCE_KEY, preference);
