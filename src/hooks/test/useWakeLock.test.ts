import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWakeLock } from '../useWakeLock';
import { stubWakeLock, unstubWakeLock } from '../../test/wakeLock';

/** Lets the fake wake lock's promises settle. */
const settle = () => act(async () => {});

afterEach(unstubWakeLock);

describe('useWakeLock', () => {
  it('asks for nothing while off', async () => {
    const wakeLock = stubWakeLock();
    renderHook(() => useWakeLock(false));
    await settle();

    expect(wakeLock.request).not.toHaveBeenCalled();
  });

  it('does nothing where the browser has no wake lock', () => {
    expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
  });

  it('keeps the screen on while on, and lets it go when turned off or unmounted', async () => {
    const wakeLock = stubWakeLock();
    const { rerender, unmount } = renderHook(({ on }) => useWakeLock(on), {
      initialProps: { on: true },
    });
    await settle();
    expect(wakeLock.request).toHaveBeenCalledWith('screen');
    expect(wakeLock.held()).toBe(1);

    rerender({ on: false });
    expect(wakeLock.held()).toBe(0);

    rerender({ on: true });
    await settle();
    expect(wakeLock.held()).toBe(1);

    unmount();
    expect(wakeLock.held()).toBe(0);
  });

  it('asks again when the page is back in view, once', async () => {
    const wakeLock = stubWakeLock();
    renderHook(() => useWakeLock(true));
    await settle();

    act(() => wakeLock.hide());
    await settle();
    expect(wakeLock.held()).toBe(0);
    expect(wakeLock.request).toHaveBeenCalledTimes(1);

    act(() => wakeLock.show());
    await settle();
    expect(wakeLock.held()).toBe(1);

    // Visible again while the lock is still held: no second lock.
    act(() => wakeLock.show());
    await settle();
    expect(wakeLock.request).toHaveBeenCalledTimes(2);
  });

  it('waits for the page to be in view', async () => {
    const wakeLock = stubWakeLock();
    wakeLock.hide();
    renderHook(() => useWakeLock(true));
    await settle();
    expect(wakeLock.request).not.toHaveBeenCalled();

    act(() => wakeLock.show());
    await settle();
    expect(wakeLock.held()).toBe(1);
  });

  it('lets the screen sleep when the browser refuses', async () => {
    const wakeLock = stubWakeLock({ refuse: true });
    renderHook(() => useWakeLock(true));
    await settle();

    expect(wakeLock.request).toHaveBeenCalledTimes(1);
    expect(wakeLock.held()).toBe(0);
  });

  it('keeps one lock when shown again before the first request was granted', async () => {
    const wakeLock = stubWakeLock({ defer: true });
    const { unmount } = renderHook(() => useWakeLock(true));
    act(() => wakeLock.hide());
    act(() => wakeLock.show());
    expect(wakeLock.request).toHaveBeenCalledTimes(2);

    wakeLock.grant();
    await settle();
    expect(wakeLock.held()).toBe(1);

    unmount();
    expect(wakeLock.held()).toBe(0);
  });

  it('lets go of a lock granted after unmounting', async () => {
    const wakeLock = stubWakeLock();
    const { unmount } = renderHook(() => useWakeLock(true));
    unmount();
    await settle();

    expect(wakeLock.request).toHaveBeenCalledTimes(1);
    expect(wakeLock.held()).toBe(0);
  });
});
