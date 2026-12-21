import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mui/material';

/** The part of the Battery Status API the app reads (not in TypeScript's DOM types). */
type BatteryManager = EventTarget & { level: number; charging: boolean };

declare global {
  interface Navigator {
    getBattery?: () => Promise<BatteryManager>;
  }
}

/** The battery's charge, from 0 to 1, and whether it is charging. */
export type BatteryState = { level: number; charging: boolean };

/** Whether this browser reports the battery: only Chromium-based ones have the API. */
export const batterySupported = () => typeof navigator.getBattery === 'function';

/**
 * The battery's state while `enabled`, kept up to date; null when off, unknown or unsupported.
 * Also null for a computer at 100% and charging: one without a battery reports the same.
 */
export const useBatteryLevel = (enabled: boolean) => {
  // Phones and tablets, whose main pointer is a finger, always have a battery.
  const isMobile = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const [state, setState] = useState<BatteryState | null>(null);

  useEffect(() => {
    if (!enabled || !batterySupported()) return;
    let battery: BatteryManager | undefined;
    let active = true;
    const update = () => {
      if (battery) setState({ level: battery.level, charging: battery.charging });
    };

    navigator.getBattery!().then(
      (manager) => {
        // Turned off or unmounted while the browser was answering.
        if (!active) return;
        battery = manager;
        battery.addEventListener('levelchange', update);
        battery.addEventListener('chargingchange', update);
        update();
      },
      () => {
        // Refused (a permissions policy): show no battery.
      },
    );

    return () => {
      active = false;
      battery?.removeEventListener('levelchange', update);
      battery?.removeEventListener('chargingchange', update);
    };
  }, [enabled]);

  const maybeNoBattery = !isMobile && state?.level === 1 && state.charging;
  return enabled && !maybeNoBattery ? state : null;
};
