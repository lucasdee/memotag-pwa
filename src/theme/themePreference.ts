/** The theme the user picked: a fixed one, or whatever the browser (system) prefers. */
export type ThemePreference = 'system' | 'light' | 'dark' | 'extraDark';

/** A theme the app can show: the preference with `system` resolved. */
export type ResolvedTheme = Exclude<ThemePreference, 'system'>;

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  'system',
  'light',
  'dark',
  'extraDark',
];

/**
 * Where the preference is kept, so the app opens in it on this device. index.html reads
 * it too, to paint the right background before the app loads.
 */
export const THEME_PREFERENCE_KEY = 'themePreference';

const isThemePreference = (value: unknown): value is ThemePreference =>
  THEME_PREFERENCES.includes(value as ThemePreference);

/** The stored preference, or `system` when there is none (or storage is blocked). */
export const readThemePreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(THEME_PREFERENCE_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    // Storage can be blocked (privacy settings); then the preference just isn't remembered.
    return 'system';
  }
};

export const writeThemePreference = (preference: ThemePreference) => {
  try {
    localStorage.setItem(THEME_PREFERENCE_KEY, preference);
  } catch {
    // Not remembered, as above.
  }
};
