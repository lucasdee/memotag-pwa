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

/**
 * A fake `window.matchMedia` for a screen `width` pixels wide: `min-width` and `max-width`
 * queries, such as MUI's breakpoints, match as they would on it, `(pointer: coarse)` matches
 * on a `touch` screen (a phone or tablet), and nothing else matches.
 */
export const stubScreenWidth = (width: number, { touch = false } = {}) => {
  const matches = (query: string) => {
    if (query.includes('pointer: coarse')) return touch;
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    if (!min && !max) return false;
    return (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]));
  };

  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: matches(query),
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
};
