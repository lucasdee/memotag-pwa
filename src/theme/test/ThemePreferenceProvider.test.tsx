import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { Alert, Paper, useTheme } from '@mui/material';
import { ThemePreferenceProvider } from '../ThemePreferenceProvider';
import { useThemePreference } from '../useThemePreference';
import { THEME_PREFERENCE_KEY } from '../themePreference';
import { stubSystemColorScheme } from '../../test/matchMedia';
import i18n from '../../i18n/i18n';

/** Shows the preference and the theme in use. */
const Probe = () => {
  const { preference, resolved } = useThemePreference();
  const theme = useTheme();
  return (
    <output>
      {preference} {resolved} {theme.palette.mode} {theme.palette.background.default}
    </output>
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
});

describe('ThemePreferenceProvider', () => {
  it('follows the system theme by default, also when it changes', () => {
    const system = stubSystemColorScheme(true);
    render(<Probe />, { wrapper: ThemePreferenceProvider });

    expect(screen.getByRole('status')).toHaveTextContent('system dark dark #121212');

    act(() => system.setDark(false));
    expect(screen.getByRole('status')).toHaveTextContent('system light light #fff');
  });

  it('uses light for the system theme when the browser cannot tell', () => {
    // jsdom has no matchMedia.
    render(<Probe />, { wrapper: ThemePreferenceProvider });

    expect(screen.getByRole('status')).toHaveTextContent('system light light');
  });

  it('starts from the stored theme', () => {
    stubSystemColorScheme(false);
    localStorage.setItem(THEME_PREFERENCE_KEY, 'extraDark');
    render(<Probe />, { wrapper: ThemePreferenceProvider });

    expect(screen.getByRole('status')).toHaveTextContent('extraDark extraDark dark #000');
  });

  it('shows and stores a picked theme, which ignores the system', () => {
    const system = stubSystemColorScheme(true);
    const { result } = renderHook(() => useThemePreference(), {
      wrapper: ThemePreferenceProvider,
    });

    act(() => result.current.setPreference('light'));

    expect(result.current).toMatchObject({ preference: 'light', resolved: 'light' });
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('light');
    act(() => system.setDark(true));
    expect(result.current.resolved).toBe('light');
  });

  it('takes over from the colours index.html paints before the app loads', () => {
    document.documentElement.style.colorScheme = 'dark';
    document.documentElement.style.background = '#000';

    render(
      <ThemePreferenceProvider>
        <Paper />
      </ThemePreferenceProvider>,
    );

    expect(document.documentElement.getAttribute('style') ?? '').toBe('');
  });

  it('must wrap the components that use it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useThemePreference())).toThrow(/ThemePreferenceProvider/);
  });

  it('puts MUI’s own texts in the app’s language, also when it changes', async () => {
    render(<Alert onClose={() => {}}>Saved</Alert>, { wrapper: ThemePreferenceProvider });

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();

    await act(() => i18n.changeLanguage('pl'));

    expect(screen.getByRole('button', { name: 'Zamknij' })).toBeInTheDocument();
  });
});
