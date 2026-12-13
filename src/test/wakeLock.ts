import { vi } from 'vitest';

type FakeSentinel = { released: boolean; release: () => Promise<void> };

const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
};

/**
 * A fake `navigator.wakeLock` (jsdom has none) that grants every request. `held()` counts the
 * locks not released; `hide()` and `show()` change the page's visibility, and `hide()` drops
 * the locks as a browser does. Undo it with `unstubWakeLock()`.
 */
export const stubWakeLock = ({ refuse = false } = {}) => {
  const locks: FakeSentinel[] = [];
  const request = vi.fn(() => {
    if (refuse) return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
    const lock: FakeSentinel = {
      released: false,
      release: async () => {
        lock.released = true;
      },
    };
    locks.push(lock);
    return Promise.resolve(lock);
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
  };
};

/** Takes `navigator.wakeLock` away again, and the page's visibility back to jsdom's. */
export const unstubWakeLock = () => {
  delete (navigator as { wakeLock?: unknown }).wakeLock;
  delete (document as { visibilityState?: unknown }).visibilityState;
};
