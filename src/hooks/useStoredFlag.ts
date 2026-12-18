import { useSyncExternalStore } from 'react';
import { readStored, writeStored } from '../utils/storage';

/** Whether the top bar shows the date and time on this device. */
export const SHOW_CLOCK_KEY = 'topBarClock';
/** Whether the top bar shows the battery level on this device (on phones). */
export const SHOW_BATTERY_KEY = 'topBarBattery';
/** Whether signed-in pages keep the screen on (a screen wake lock) on this device. */
export const KEEP_SCREEN_ON_KEY = 'keepScreenOn';
/** Whether shopping lists group their items by category on this device; on until turned off. */
export const GROUP_BY_CATEGORY_KEY = 'shoppingGroupByCategory';

// One store for every flag: the Settings page changes a flag while the top bar, which wraps it,
// shows it, so every component reading a flag must hear about the change, not only the setter's.
const listeners = new Set<() => void>();
// The values set while the app is open, so a switch still works when storage is blocked.
const current = new Map<string, boolean>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * An on/off setting kept on this device, `initially` off unless said otherwise, and a setter
 * that stores it. Every component using the same key re-renders when it changes. Where storage
 * is blocked, a change lasts until the page is reloaded.
 */
export const useStoredFlag = (key: string, initially = false) => {
  const on = useSyncExternalStore(subscribe, () => {
    const stored = current.has(key) ? current.get(key) : readStored(key);
    return typeof stored === 'boolean' ? stored : stored === null ? initially : stored === 'on';
  });

  const setOn = (next: boolean) => {
    current.set(key, next);
    writeStored(key, next ? 'on' : 'off');
    listeners.forEach((listener) => listener());
  };

  return [on, setOn] as const;
};

/** Forgets the values set while the app was open: tests start each from empty storage. */
export const forgetStoredFlags = () => current.clear();
