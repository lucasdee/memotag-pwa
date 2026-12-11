import { createTheme, type Theme } from '@mui/material';
import { enUS, plPL, type Localization } from '@mui/material/locale';
import type { ResolvedTheme } from './themePreference';
import type { Language } from '../i18n/languagePreference';

/** MUI's own texts (an Autocomplete's Clear and No options, an Alert's Close) per language. */
const MUI_LOCALES: Record<Language, Localization> = { en: enUS, pl: plPL };

/** Extra dark's background everywhere: pure black, which OLED screens leave unlit. */
export const EXTRA_DARK_BACKGROUND = '#000';

/**
 * The light theme's app bar: dark, like the dark theme's, because the logo's blue "tag" is
 * barely visible on MUI's blue primary (about 1.2:1). On this it keeps about 4:1.
 */
export const LIGHT_APP_BAR_BACKGROUND = '#212121';

/**
 * The app's MUI theme for a resolved theme. Extra dark is the dark palette on pure black:
 * surfaces are black too, without the lighter tint dark mode gives raised surfaces, so thin
 * borders set them apart instead. Light keeps a dark app bar, so the logo reads in every theme.
 */
export const createAppTheme = (resolved: ResolvedTheme, language: Language = 'en'): Theme => {
  const locale = MUI_LOCALES[language];
  if (resolved === 'light') {
    return createTheme(
      {
        palette: { mode: 'light' },
        components: {
          MuiAppBar: {
            styleOverrides: { root: { backgroundColor: LIGHT_APP_BAR_BACKGROUND, color: '#fff' } },
          },
        },
      },
      locale,
    );
  }
  if (resolved === 'dark') return createTheme({ palette: { mode: 'dark' } }, locale);

  const base = createTheme({
    palette: {
      mode: 'dark',
      background: { default: EXTRA_DARK_BACKGROUND, paper: EXTRA_DARK_BACKGROUND },
    },
  });
  const border = `1px solid ${base.palette.divider}`;
  return createTheme(
    base,
    {
      components: {
        MuiPaper: {
          styleOverrides: {
            root: {
              backgroundImage: 'none',
              // Outlined surfaces have a border already.
              variants: [{ props: { variant: 'elevation' }, style: { border } }],
            },
          },
        },
        MuiAppBar: {
          styleOverrides: {
            root: { backgroundColor: EXTRA_DARK_BACKGROUND, border: 0, borderBottom: border },
          },
        },
      },
    },
    locale,
  );
};
