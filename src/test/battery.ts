/**
 * A fake `navigator.getBattery` (jsdom has none) reporting `level` and `charging`. `set`
 * changes them and fires the events a browser fires. Undo it with `unstubBattery()`.
 */
export const stubBattery = (level: number, charging = false) => {
  const battery = Object.assign(new EventTarget(), { level, charging });
  Object.defineProperty(navigator, 'getBattery', {
    configurable: true,
    value: () => Promise.resolve(battery),
  });

  return {
    set: (next: { level?: number; charging?: boolean }) => {
      if (next.level !== undefined) {
        battery.level = next.level;
        battery.dispatchEvent(new Event('levelchange'));
      }
      if (next.charging !== undefined) {
        battery.charging = next.charging;
        battery.dispatchEvent(new Event('chargingchange'));
      }
    },
  };
};

/** A `navigator.getBattery` that refuses, as a browser does when a permissions policy blocks it. */
export const stubBatteryRefused = () =>
  Object.defineProperty(navigator, 'getBattery', {
    configurable: true,
    value: () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError')),
  });

/** Takes `navigator.getBattery` away again, as jsdom has it. */
export const unstubBattery = () => {
  delete (navigator as { getBattery?: unknown }).getBattery;
};
