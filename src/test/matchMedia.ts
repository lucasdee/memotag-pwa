import { vi } from 'vitest';

/**
 * A fake `window.matchMedia` (jsdom has none) where `(prefers-color-scheme: dark)` matches
 * while `dark` is set. `setDark` changes it and tells the listeners, as a browser does when
 * the system switches between light and dark.
 */
export const stubSystemColorScheme = (initiallyDark: boolean) => {
  let dark = initiallyDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const matches = (query: string) => query.includes('prefers-color-scheme: dark') && dark;

  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return matches(query);
    },
    addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
    addListener: (listener: (event: MediaQueryListEvent) => void) => listeners.add(listener),
    removeListener: (listener: (event: MediaQueryListEvent) => void) => listeners.delete(listener),
  }));

  return {
    setDark: (next: boolean) => {
      dark = next;
      listeners.forEach((listener) => listener({ matches: next } as MediaQueryListEvent));
    },
  };
};
