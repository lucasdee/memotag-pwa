import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formattingLocale,
  LANGUAGE_PREFERENCE_KEY,
  readLanguagePreference,
  resolveLanguage,
  writeLanguagePreference,
} from '../languagePreference';

afterEach(() => vi.restoreAllMocks());

describe('readLanguagePreference and writeLanguagePreference', () => {
  it('is system until a language is picked, which is then remembered', () => {
    expect(readLanguagePreference()).toBe('system');

    writeLanguagePreference('pl');

    expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBe('pl');
    expect(readLanguagePreference()).toBe('pl');
  });

  it('ignores a stored value that is not a preference', () => {
    localStorage.setItem(LANGUAGE_PREFERENCE_KEY, 'de');

    expect(readLanguagePreference()).toBe('system');
  });

  it('keeps working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => writeLanguagePreference('pl')).not.toThrow();
    expect(readLanguagePreference()).toBe('system');
  });
});

describe('resolveLanguage', () => {
  it('is the language picked, whatever the browser prefers', () => {
    expect(resolveLanguage('pl', ['en-US'])).toBe('pl');
    expect(resolveLanguage('en', ['pl-PL'])).toBe('en');
  });

  it.each([
    [['pl-PL', 'en-US'], 'pl'],
    [['en-GB', 'pl'], 'en'],
    [['de-DE', 'PL', 'en'], 'pl'],
    [['de-DE', 'fr'], 'en'],
    [[], 'en'],
  ])('is, for system with browser languages %j, the first the app has: %s', (browser, language) => {
    expect(resolveLanguage('system', browser)).toBe(language);
  });
});

describe('formattingLocale', () => {
  it('uses the browser’s own tag for the app’s language', () => {
    expect(formattingLocale('en', ['de-DE', 'en-GB'])).toBe('en-GB');
    expect(formattingLocale('pl', ['pl-PL', 'en'])).toBe('pl-PL');
  });

  it('is the language itself when the browser has no tag for it', () => {
    expect(formattingLocale('pl', ['en-US'])).toBe('pl');
  });
});
