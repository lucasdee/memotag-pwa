import { useLayoutEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { createAppTheme } from './createAppTheme';
import { ThemePreferenceContext } from './ThemePreferenceContext';
import {
  readThemePreference,
  writeThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from './themePreference';

/**
 * Gives the app its MUI theme, from the user's theme preference (kept in localStorage).
 * The `system` preference follows the browser's light or dark setting, also when it changes
 * while the app is open.
 */
export const ThemePreferenceProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState(readThemePreference);
  // noSsr: read the media query on the first render, so a dark system never shows light first.
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const resolved: ResolvedTheme =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
  const theme = useMemo(() => createAppTheme(resolved), [resolved]);

  // index.html paints the stored theme before the app loads; from now on CssBaseline does,
  // and must not be overridden when the theme changes.
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.removeProperty('color-scheme');
    style.removeProperty('background');
  }, []);

  const value = useMemo(
    () => ({
      preference,
      resolved,
      setPreference: (next: ThemePreference) => {
        setPreferenceState(next);
        writeThemePreference(next);
      },
    }),
    [preference, resolved],
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        {/* enableColorScheme: scrollbars and native controls follow the theme too. */}
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ThemePreferenceContext.Provider>
  );
};
