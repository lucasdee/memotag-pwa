import { describe, expect, it } from 'vitest';
import i18n from '../i18n';

// setupTests.ts has started i18next, as main.tsx does.
describe('i18n', () => {
  it('starts in English', () => {
    expect(i18n.language).toBe('en');
    expect(i18n.t('common.cancel')).toBe('Cancel');
  });

  it('keeps the page’s language in step with its own', async () => {
    document.documentElement.lang = '';

    await i18n.changeLanguage('en');

    expect(document.documentElement.lang).toBe('en');
  });
});
