/**
 * Browser APIs that jsdom lacks, which ClampedBox and ProseMirror (in Milkdown) call.
 * jsdom does no layout, so these report empty sizes.
 */

const observers = new Set<FakeResizeObserver>();

class FakeResizeObserver implements ResizeObserver {
  readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {
    observers.add(this);
  }
  unobserve() {}
  disconnect() {
    observers.delete(this);
  }
}

/** Calls every observing ResizeObserver, as a browser would after a layout change. */
export const resizeAll = () => observers.forEach((observer) => observer.callback([], observer));

export const installDomPolyfills = () => {
  globalThis.ResizeObserver ??= FakeResizeObserver;

  const emptyRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList;
  Range.prototype.getClientRects ??= emptyRects;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
  Document.prototype.elementFromPoint ??= () => null;
};
