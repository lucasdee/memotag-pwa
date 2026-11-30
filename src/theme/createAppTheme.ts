import { createTheme, type Theme } from '@mui/material';
import type { ResolvedTheme } from './themePreference';

/** Extra dark's background everywhere: pure black, which OLED screens leave unlit. */
export const EXTRA_DARK_BACKGROUND = '#000';

/**
 * The app's MUI theme for a resolved theme. Extra dark is the dark palette on pure black:
 * surfaces are black too, without the lighter tint dark mode gives raised surfaces, so thin
 * borders set them apart instead.
 */
export const createAppTheme = (resolved: ResolvedTheme): Theme => {
  if (resolved !== 'extraDark') return createTheme({ palette: { mode: resolved } });

  const base = createTheme({
    palette: {
      mode: 'dark',
      background: { default: EXTRA_DARK_BACKGROUND, paper: EXTRA_DARK_BACKGROUND },
    },
  });
  const border = `1px solid ${base.palette.divider}`;
  return createTheme(base, {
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
  });
};
