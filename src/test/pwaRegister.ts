import { vi } from 'vitest';
import type { RegisterSWOptions } from 'vite-plugin-pwa/types';

/**
 * Stands in for vite-plugin-pwa's `virtual:pwa-register/react` in unit tests (aliased in
 * vite.config.ts): it registers nothing. A test fires the registration's callbacks itself,
 * reading them from `registeredOptions()`, and checks Reload with `updateServiceWorker`.
 */
export const updateServiceWorker = vi.fn<(reloadPage?: boolean) => Promise<void>>(() =>
  Promise.resolve(),
);

type State = readonly [boolean, () => void];

export const useRegisterSW = vi.fn<
  (options?: RegisterSWOptions) => {
    needRefresh: State;
    offlineReady: State;
    updateServiceWorker: typeof updateServiceWorker;
  }
>(() => ({
  needRefresh: [false, () => {}],
  offlineReady: [false, () => {}],
  updateServiceWorker,
}));

/** The options the last render passed to `useRegisterSW`. */
export const registeredOptions = (): RegisterSWOptions => useRegisterSW.mock.lastCall?.[0] ?? {};
