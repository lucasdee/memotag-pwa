import { vi } from 'vitest';

type FakeSentinel = { released: boolean; release: () => Promise<void> };

const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
};

/**
 * A fake `navigator.wakeLock` (jsdom has none) that grants every request, or with `defer`
 * only when `grant()` is called. `held()` counts the locks granted and not released; `hide()`
 * and `show()` change the page's visibility, and `hide()` drops the locks as a browser does.
 * Undo it with `unstubWakeLock()`.
 */
export const stubWakeLock = ({ refuse = false, defer = false } = {}) => {
  const locks: FakeSentinel[] = [];
  const pending: (() => void)[] = [];
  const grantLock = () => {
    const lock: FakeSentinel = {
      released: false,
      release: async () => {
        lock.released = true;
      },
    };
    locks.push(lock);
    return lock;
  };
  const request = vi.fn(() => {
    if (refuse) return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
    if (!defer) return Promise.resolve(grantLock());
    return new Promise<FakeSentinel>((resolve) => pending.push(() => resolve(grantLock())));
  });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

  return {
    request,
    held: () => locks.filter((lock) => !lock.released).length,
    hide: () => {
      locks.forEach((lock) => (lock.released = true));
      setVisibility('hidden');
    },
    show: () => setVisibility('visible'),
    grant: () => pending.splice(0).forEach((grantPending) => grantPending()),
  };
};

/** Takes `navigator.wakeLock` away again, and the page's visibility back to jsdom's. */
export const unstubWakeLock = () => {
  delete (navigator as { wakeLock?: unknown }).wakeLock;
  delete (document as { visibilityState?: unknown }).visibilityState;
};
