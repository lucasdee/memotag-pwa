/**
 * Browser APIs that jsdom lacks, which ClampedBox, MemosPage and ProseMirror (in Milkdown)
 * call. jsdom does no layout, so these report empty sizes, and nothing is ever in view.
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

const intersectionObservers = new Set<FakeIntersectionObserver>();

class FakeIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly scrollMargin = '0px';
  readonly thresholds = [0];
  readonly callback: IntersectionObserverCallback;
  private readonly targets = new Set<Element>();
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element) {
    this.targets.add(target);
    intersectionObservers.add(this);
  }
  unobserve(target: Element) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
    intersectionObservers.delete(this);
  }
  takeRecords() {
    return [];
  }
  /** Reports every observed element as having scrolled into view. */
  intersect() {
    const entries = [...this.targets].map(
      (target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry,
    );
    if (entries.length > 0) this.callback(entries, this);
  }
}

/** Reports every observed element as in view, as a browser would after scrolling to it. */
export const scrollIntoViewAll = () =>
  [...intersectionObservers].forEach((observer) => observer.intersect());

export const installDomPolyfills = () => {
  globalThis.ResizeObserver ??= FakeResizeObserver;
  globalThis.IntersectionObserver ??= FakeIntersectionObserver;

  const emptyRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList;
  Range.prototype.getClientRects ??= emptyRects;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
  Document.prototype.elementFromPoint ??= () => null;
};
