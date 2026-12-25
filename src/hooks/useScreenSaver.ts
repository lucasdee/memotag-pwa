import { useCallback, useEffect, useState } from 'react';
import {
  KEEP_SCREEN_ON_KEY,
  SCREEN_SAVER_BRIGHTNESS_KEY,
  SCREEN_SAVER_DELAY_KEY,
  SCREEN_SAVER_KEY,
  useStoredChoice,
  useStoredFlag,
} from './useStoredFlag';

/** The times without activity to choose from, in minutes (as they are stored). */
const SCREEN_SAVER_DELAYS = ['1', '2', '5', '10', '15', '30', '60', '120', '240'] as const;

/** After how many minutes without activity the screen saver starts, the choices, and a setter. */
export const useScreenSaverDelay = () => {
  const [delay, setDelay] = useStoredChoice(SCREEN_SAVER_DELAY_KEY, SCREEN_SAVER_DELAYS, '5');
  return { delay, setDelay, delays: SCREEN_SAVER_DELAYS };
};

/** The screen saver's brightnesses to choose from, in percent (as they are stored). */
const BRIGHTNESSES = ['10', '20', '30', '40', '50', '60', '70', '80', '90', '100'] as const;

/**
 * How bright the screen saver's content is, in percent (60 unless changed), and a setter. Never 0,
 * where it would show nothing and look switched off.
 */
export const useScreenSaverBrightness = () => {
  const [brightness, setBrightness] = useStoredChoice(
    SCREEN_SAVER_BRIGHTNESS_KEY,
    BRIGHTNESSES,
    '60',
  );
  return [
    Number(brightness),
    (percent: number) => setBrightness(String(percent) as typeof brightness),
  ] as const;
};

const PREVIEW_EVENT = 'screensaverpreview';

/** Shows the app's one screen saver now, whatever the settings say. */
export const previewScreenSaver = () => window.dispatchEvent(new Event(PREVIEW_EVENT));

/** Whether the browser can say text out loud (the Web Speech API), for the bouncing logo. */
export const speechSupported = () => 'speechSynthesis' in window;

// `input` for text that comes without keys, such as dictation.
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input'];

/**
 * Whether the screen saver shows, and a function that closes it. It starts by itself after the
 * chosen time without activity, when it and Keep the screen on are both turned on. The time
 * starts over when the page is hidden and shown again, so nobody comes back to a screen saver
 * that was only due.
 */
export const useScreenSaver = () => {
  const [keepScreenOn] = useStoredFlag(KEEP_SCREEN_ON_KEY);
  const [enabled] = useStoredFlag(SCREEN_SAVER_KEY);
  const { delay } = useScreenSaverDelay();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const waiting = keepScreenOn && enabled && !open;

  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restart = () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      timer = setTimeout(() => setOpen(true), Number(delay) * 60_000);
    };

    restart();
    // Captured, so a component that stops an event's propagation doesn't hide the activity.
    const options = { capture: true, passive: true };
    ACTIVITY.forEach((type) => window.addEventListener(type, restart, options));
    document.addEventListener('visibilitychange', restart);

    return () => {
      clearTimeout(timer);
      ACTIVITY.forEach((type) => window.removeEventListener(type, restart, options));
      document.removeEventListener('visibilitychange', restart);
    };
  }, [waiting, delay]);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(PREVIEW_EVENT, show);
    return () => window.removeEventListener(PREVIEW_EVENT, show);
  }, []);

  return [open, close] as const;
};
