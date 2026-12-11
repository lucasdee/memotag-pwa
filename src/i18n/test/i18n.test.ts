import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n, { currentLanguage, setLanguagePreference } from '../i18n';
import { LANGUAGE_PREFERENCE_KEY } from '../languagePreference';
import { stubBrowserLanguages } from '../../test/browserLanguages';

afterEach(() => vi.restoreAllMocks());

// setupTests.ts has started i18next, as main.tsx does, in jsdom's language (en-US).
describe('i18n', () => {
  it('starts in the browser’s language', () => {
    expect(currentLanguage()).toBe('en');
    expect(i18n.t('common.cancel')).toBe('Cancel');
  });

  it('keeps the page’s language in step with its own', async () => {
    document.documentElement.lang = '';

    await i18n.changeLanguage('pl');
    expect(document.documentElement.lang).toBe('pl');

    await i18n.changeLanguage('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches to a picked language and remembers it', async () => {
    await setLanguagePreference('pl');

    expect(currentLanguage()).toBe('pl');
    expect(i18n.t('common.cancel')).toBe('Anuluj');
    expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBe('pl');

    await setLanguagePreference('system');
    expect(currentLanguage()).toBe('en');
    expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBe('system');
  });

  it('follows the browser’s languages when they change, while System is picked', async () => {
    stubBrowserLanguages(['pl-PL', 'en']);

    await vi.waitFor(() => expect(currentLanguage()).toBe('pl'));
  });

  it('stays in a picked language when the browser’s languages change', async () => {
    await setLanguagePreference('en');

    stubBrowserLanguages(['pl-PL']);

    expect(currentLanguage()).toBe('en');
  });

  // Polish has three forms for whole numbers: 1 tag, 2–4 tagi (but 12–14 tagów), 5+ tagów.
  it.each([
    [1, 'Możesz dodać najwyżej 1 tag'],
    [2, 'Możesz dodać najwyżej 2 tagi'],
    [5, 'Możesz dodać najwyżej 5 tagów'],
    [12, 'Możesz dodać najwyżej 12 tagów'],
    [22, 'Możesz dodać najwyżej 22 tagi'],
    [25, 'Możesz dodać najwyżej 25 tagów'],
  ])('writes %i in the right Polish plural form', (count, text) => {
    expect(i18n.t('validation.tooManyTags', { count, lng: 'pl' })).toBe(text);
  });

  it('writes Polish numbers the Polish way, and English ones as the API does', () => {
    // Polish groups thousands with a non-breaking space.
    expect(i18n.t('validation.contentTooLong', { count: 21845, lng: 'pl' })).toBe(
      'Treść może mieć najwyżej 21 845 znaków',
    );
    expect(i18n.t('validation.contentTooLong', { count: 21845, lng: 'en' })).toBe(
      'Please provide content that is at most 21845 characters long',
    );
  });
});
