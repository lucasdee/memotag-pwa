import i18n, { type ParseKeysWithoutVariables } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';
import pl from './locales/pl/translation.json';
import {
  isLanguage,
  LANGUAGES,
  readLanguagePreference,
  resolveLanguage,
  writeLanguagePreference,
  type Language,
  type LanguagePreference,
} from './languagePreference';

/**
 * Every language's texts, bundled: they are small, and the app must work offline. Typed
 * against the English ones, so `tsc` fails when another language lacks one of them.
 */
export const resources = {
  en: { translation: en },
  pl: { translation: pl },
} satisfies Record<Language, { translation: typeof en }>;

/** Follows the browser's languages when the user changes them, while they pick System. */
const followBrowser = () => {
  if (readLanguagePreference() !== 'system') return;
  void i18n.changeLanguage(resolveLanguage('system', navigator.languages));
};

/**
 * Starts i18next in the language picked on this device, or the browser's: components get
 * their texts with `useTranslation()`, plain functions with `i18n.t`. Resolves at once, as
 * the texts are bundled; main.tsx awaits it before rendering.
 */
export const initI18n = async () => {
  await i18n.use(initReactI18next).init({
    resources,
    lng: resolveLanguage(readLanguagePreference(), navigator.languages),
    // i18next 27 has no fallback language unless one is set.
    fallbackLng: 'en',
    supportedLngs: [...LANGUAGES],
    // React escapes what it renders, so the texts aren't escaped a second time.
    interpolation: { escapeValue: false },
    // Nothing is ever loading, and a component suspending without a Suspense boundary
    // would log a warning, which fails the E2E tests.
    react: { useSuspense: false },
  });
  // The page's language, for screen readers and the browser (hyphenation, translation).
  document.documentElement.lang = i18n.language;
  i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language;
  });
  window.addEventListener('languagechange', followBrowser);
};

/** The language the app shows. */
export const currentLanguage = (): Language =>
  isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';

/** Remembers the language picked on this device, and switches to it. */
export const setLanguagePreference = async (preference: LanguagePreference) => {
  writeLanguagePreference(preference);
  await i18n.changeLanguage(resolveLanguage(preference, navigator.languages));
};

/** A key whose text takes no values, for labels kept in static lists such as menus. */
export type LabelKey = ParseKeysWithoutVariables;

export default i18n;
