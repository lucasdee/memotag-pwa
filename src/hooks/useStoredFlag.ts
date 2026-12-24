import { useSyncExternalStore } from 'react';
import { readStored, writeStored } from '../utils/storage';

/** Whether the top bar shows the date and time on this device. */
export const SHOW_CLOCK_KEY = 'topBarClock';
/** Whether the top bar shows the battery level on this device. */
export const SHOW_BATTERY_KEY = 'topBarBattery';
/** Whether signed-in pages keep the screen on (a screen wake lock) on this device. */
export const KEEP_SCREEN_ON_KEY = 'keepScreenOn';
/** Whether the screen saver starts by itself on this device, while the screen is kept on. */
export const SCREEN_SAVER_KEY = 'screenSaver';
/** After how many minutes without activity the screen saver starts on this device. */
export const SCREEN_SAVER_DELAY_KEY = 'screenSaverDelay';
/** How bright the screen saver's content is on this device, in percent (a number, not a flag). */
export const SCREEN_SAVER_BRIGHTNESS_KEY = 'screenSaverBrightness';
/** Whether the screen saver bounces the logo across the screen, as an old DVD player did. */
export const SCREEN_SAVER_BOUNCE_KEY = 'screenSaverBounce';
/** Whether the bouncing logo's best count of corner hits shows; on until turned off. */
export const SCREEN_SAVER_SHOW_BEST_KEY = 'screenSaverShowBest';
/** Whether the bouncing logo counts only exact corner hits, rather than near ones. */
export const SCREEN_SAVER_EXACT_KEY = 'screenSaverExactCorners';
/** The best count of corner hits on this device, near ones counted (a number, not a flag). */
export const SCREEN_SAVER_BEST_KEY = 'screenSaverBest';
/** The best count of exact corner hits on this device (a number, not a flag). */
export const SCREEN_SAVER_BEST_EXACT_KEY = 'screenSaverBestExact';
/** The fewest bounces between two corner hits on this device, near ones counted (a number). */
export const SCREEN_SAVER_FEWEST_KEY = 'screenSaverFewest';
/** The fewest bounces between two exact corner hits on this device (a number, not a flag). */
export const SCREEN_SAVER_FEWEST_EXACT_KEY = 'screenSaverFewestExact';
/** Whether the bouncing logo's corner hits are read out to screen readers on this device. */
export const SCREEN_SAVER_ANNOUNCE_KEY = 'screenSaverAnnounce';
/** Whether shopping lists group their items by category on this device; on until turned off. */
export const GROUP_BY_CATEGORY_KEY = 'shoppingGroupByCategory';

// One store for every setting: the Settings page changes one while the top bar, which wraps it,
// shows it, so every component reading a setting must hear about the change, not only the setter's.
const listeners = new Set<() => void>();
// The values set while the app is open, so a switch still works when storage is blocked.
const current = new Map<string, string>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The value kept under `key`, null when there is none, and a setter that stores it. */
const useStoredValue = (key: string) => {
  const value = useSyncExternalStore(subscribe, () => current.get(key) ?? readStored(key));

  const setValue = (next: string) => {
    current.set(key, next);
    writeStored(key, next);
    listeners.forEach((listener) => listener());
  };

  return [value, setValue] as const;
};

/**
 * An on/off setting kept on this device, `initially` off unless said otherwise, and a setter
 * that stores it. Every component using the same key re-renders when it changes. Where storage
 * is blocked, a change lasts until the page is reloaded.
 */
export const useStoredFlag = (key: string, initially = false) => {
  const [stored, setStored] = useStoredValue(key);
  const on = stored === null ? initially : stored === 'on';

  return [on, (next: boolean) => setStored(next ? 'on' : 'off')] as const;
};

/** Like useStoredFlag, for a setting that is one of `allowed`; `fallback` for anything else. */
export const useStoredChoice = <T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
) => {
  const [stored, setStored] = useStoredValue(key);
  const choice = allowed.includes(stored as T) ? (stored as T) : fallback;

  return [choice, setStored as (next: T) => void] as const;
};

/** Forgets the values set while the app was open: tests start each from empty storage. */
export const forgetStoredFlags = () => current.clear();
