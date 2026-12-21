import type { Page } from '@playwright/test';

/**
 * Gives the page a battery, at 42% and not charging unless said otherwise, whatever the machine
 * running the tests has. Call it before the page loads.
 */
export const stubBattery = (page: Page, state = { level: 0.42, charging: false }) =>
  page.addInitScript((initial) => {
    const battery = Object.assign(new EventTarget(), initial);
    Object.defineProperty(navigator, 'getBattery', { value: () => Promise.resolve(battery) });
  }, state);
