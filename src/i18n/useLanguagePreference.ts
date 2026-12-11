import { useState } from 'react';
import { setLanguagePreference } from './i18n';
import { readLanguagePreference, type LanguagePreference } from './languagePreference';

/**
 * The language picked on this device (or `system`), and a setter that remembers a new choice
 * and switches the app to it. The language itself lives in i18next: components re-render
 * through `useTranslation()`, so no provider is needed.
 */
export const useLanguagePreference = () => {
  const [preference, setPreferenceState] = useState(readLanguagePreference);

  const setPreference = (next: LanguagePreference) => {
    setPreferenceState(next);
    void setLanguagePreference(next);
  };

  return { preference, setPreference };
};
