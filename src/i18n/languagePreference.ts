/** The languages the app has texts in. */
export const LANGUAGES = ['en', 'pl'] as const;

export type Language = (typeof LANGUAGES)[number];

/** The language the user picked: a fixed one, or whatever the browser prefers (system). */
export type LanguagePreference = 'system' | Language;

export const LANGUAGE_PREFERENCES: readonly LanguagePreference[] = ['system', ...LANGUAGES];

/** Where the preference is kept, so the app opens in it on this device. */
export const LANGUAGE_PREFERENCE_KEY = 'languagePreference';

const isLanguagePreference = (value: unknown): value is LanguagePreference =>
  LANGUAGE_PREFERENCES.includes(value as LanguagePreference);

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.includes(value as Language);

/** The stored preference, or `system` when there is none (or storage is blocked). */
export const readLanguagePreference = (): LanguagePreference => {
  try {
    const stored = localStorage.getItem(LANGUAGE_PREFERENCE_KEY);
    return isLanguagePreference(stored) ? stored : 'system';
  } catch {
    // Storage can be blocked (privacy settings); then the preference just isn't remembered.
    return 'system';
  }
};

export const writeLanguagePreference = (preference: LanguagePreference) => {
  try {
    localStorage.setItem(LANGUAGE_PREFERENCE_KEY, preference);
  } catch {
    // Not remembered, as above.
  }
};

/** A language tag's language: `pl` for `pl-PL`. */
const languageOf = (tag: string) => tag.split('-')[0].toLowerCase();

/**
 * The language to show for a preference: the one picked, or for `system` the first of the
 * browser's languages (`navigator.languages`, in the user's order) that the app has, and
 * English when it has none of them.
 */
export const resolveLanguage = (
  preference: LanguagePreference,
  browserLanguages: readonly string[],
): Language =>
  preference === 'system'
    ? (browserLanguages.map(languageOf).find(isLanguage) ?? 'en')
    : preference;

/**
 * The locale to write dates in: the browser's own tag for the app's language, when it has
 * one, so that English dates follow the user's English (`en-GB` writes "10 December 2026",
 * `en-US` "December 10, 2026"); otherwise the language itself.
 */
export const formattingLocale = (language: Language, browserLanguages: readonly string[]) =>
  browserLanguages.find((tag) => languageOf(tag) === language) ?? language;
