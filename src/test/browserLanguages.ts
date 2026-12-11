import { vi } from 'vitest';

/**
 * Makes the browser prefer `languages` (`navigator.languages`; jsdom's are `en-US` and `en`)
 * and tells the app, as a browser does when the user changes them. Undo it with
 * `vi.restoreAllMocks()`.
 */
export const stubBrowserLanguages = (languages: string[]) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
  window.dispatchEvent(new Event('languagechange'));
};
