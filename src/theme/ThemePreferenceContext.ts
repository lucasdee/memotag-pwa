import { createContext } from 'react';
import type { ResolvedTheme, ThemePreference } from './themePreference';

export type ThemePreferenceContextValue = {
  /** What the user picked; `system` by default. */
  preference: ThemePreference;
  /** The theme shown: the preference, with `system` resolved to light or dark. */
  resolved: ResolvedTheme;
  /** Shows the theme and remembers it on this device. */
  setPreference: (preference: ThemePreference) => void;
};

export const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);
