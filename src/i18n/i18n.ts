import i18n, { type ParseKeysWithoutVariables } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';

/** Every language's texts, bundled: they are small, and the app must work offline. */
export const resources = { en: { translation: en } };

/**
 * Starts i18next: components get their texts with `useTranslation()`, plain functions with
 * `i18n.t`. Resolves at once, as the texts are bundled; main.tsx awaits it before rendering.
 */
export const initI18n = async () => {
  await i18n.use(initReactI18next).init({
    resources,
    lng: 'en',
    // i18next 27 has no fallback language unless one is set.
    fallbackLng: 'en',
    supportedLngs: Object.keys(resources),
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
};

/** A key whose text takes no values, for labels kept in static lists such as menus. */
export type LabelKey = ParseKeysWithoutVariables;

export default i18n;
