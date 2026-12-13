import { useEffect } from 'react';

/** Whether this browser can keep the screen on: the Screen Wake Lock API, in secure contexts. */
export const wakeLockSupported = () => 'wakeLock' in navigator;

/**
 * Keeps the screen on, and the device awake, while `enabled` and the page is visible. The
 * browser drops the lock whenever the page is hidden, so it is asked for again on return.
 */
export const useWakeLock = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled || !wakeLockSupported()) return;
    let sentinel: WakeLockSentinel | undefined;
    let active = true;

    const request = () => {
      if (document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return;
      navigator.wakeLock.request('screen').then(
        (lock) => {
          // Turned off or unmounted while the browser was answering, or a second request
          // (hidden and shown again before the first was granted): keep one lock only.
          if (active && (!sentinel || sentinel.released)) sentinel = lock;
          else void lock.release();
        },
        () => {
          // Refused (battery saver, a permissions policy, or hidden meanwhile): the screen
          // sleeps as usual, and the next return to the page asks again.
        },
      );
    };

    request();
    document.addEventListener('visibilitychange', request);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', request);
      void sentinel?.release();
    };
  }, [enabled]);
};
