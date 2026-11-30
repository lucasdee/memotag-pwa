import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_PREFERENCE_KEY,
  readThemePreference,
  writeThemePreference,
} from '../themePreference';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('theme preference storage', () => {
  it('is the system theme until one is picked', () => {
    expect(readThemePreference()).toBe('system');
  });

  it('reads back the theme written', () => {
    writeThemePreference('extraDark');

    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('extraDark');
    expect(readThemePreference()).toBe('extraDark');
  });

  it('ignores a value it does not know', () => {
    localStorage.setItem(THEME_PREFERENCE_KEY, 'purple');

    expect(readThemePreference()).toBe('system');
  });

  it('gets by when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(() => writeThemePreference('dark')).not.toThrow();
    expect(readThemePreference()).toBe('system');
  });
});
