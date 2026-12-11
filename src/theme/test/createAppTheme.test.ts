import { describe, expect, it } from 'vitest';
import { createAppTheme } from '../createAppTheme';

describe('createAppTheme', () => {
  it('makes light and dark themes', () => {
    expect(createAppTheme('light').palette.mode).toBe('light');
    expect(createAppTheme('dark').palette.mode).toBe('dark');
    expect(createAppTheme('dark').palette.background.default).toBe('#121212');
  });

  it('gives the light theme a dark app bar, so the logo reads on it', () => {
    expect(createAppTheme('light').components?.MuiAppBar?.styleOverrides?.root).toMatchObject({
      backgroundColor: '#212121',
      color: '#fff',
    });
  });

  it('makes extra dark a dark theme on pure black, borders instead of tinted surfaces', () => {
    const theme = createAppTheme('extraDark');

    expect(theme.palette.mode).toBe('dark');
    expect(theme.palette.background).toMatchObject({ default: '#000', paper: '#000' });
    expect(theme.components?.MuiPaper?.styleOverrides?.root).toMatchObject({
      backgroundImage: 'none',
      variants: [
        {
          props: { variant: 'elevation' },
          style: { border: `1px solid ${theme.palette.divider}` },
        },
      ],
    });
    expect(theme.components?.MuiAppBar?.styleOverrides?.root).toMatchObject({
      backgroundColor: '#000',
    });
  });
});

describe('MUI’s own texts', () => {
  it.each(['light', 'dark', 'extraDark'] as const)('are in the app’s language (%s)', (resolved) => {
    const autocomplete = (language?: 'en' | 'pl') =>
      createAppTheme(resolved, language).components?.MuiAutocomplete?.defaultProps;

    // English is MUI's own language: its English locale changes nothing.
    expect(autocomplete()?.clearText).toBeUndefined();
    expect(autocomplete('pl')).toMatchObject({ clearText: 'Wyczyść', noOptionsText: 'Brak opcji' });
  });
});
