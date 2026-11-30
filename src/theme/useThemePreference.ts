import { useContext } from 'react';
import { ThemePreferenceContext, type ThemePreferenceContextValue } from './ThemePreferenceContext';

export const useThemePreference = (): ThemePreferenceContextValue => {
  const value = useContext(ThemePreferenceContext);
  if (!value) throw new Error('useThemePreference must be used inside a ThemePreferenceProvider');
  return value;
};
