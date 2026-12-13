import { useEffect, useState } from 'react';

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

/** The battery's state while `enabled`, kept up to date; null when off, unknown or unsupported. */
export const useBatteryLevel = (enabled: boolean) => {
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

  return enabled ? state : null;
};
