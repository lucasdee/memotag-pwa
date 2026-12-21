import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { previewScreenSaver, useScreenSaver, useScreenSaverDelay } from '../useScreenSaver';
import { KEEP_SCREEN_ON_KEY, SCREEN_SAVER_DELAY_KEY, SCREEN_SAVER_KEY } from '../useStoredFlag';
import { stubWakeLock, unstubWakeLock } from '../../test/wakeLock';

const MINUTE = 60_000;

const render = () => {
  const { result } = renderHook(useScreenSaver);
  return { open: () => result.current[0], close: () => act(() => result.current[1]()) };
};
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.setItem(KEEP_SCREEN_ON_KEY, 'on');
  localStorage.setItem(SCREEN_SAVER_KEY, 'on');
});

afterEach(() => {
  vi.useRealTimers();
  unstubWakeLock();
});

describe('useScreenSaver', () => {
  it('starts after 5 minutes without activity, and again after it was closed', () => {
    const saver = render();

    wait(5 * MINUTE - 1);
    expect(saver.open()).toBe(false);
    wait(1);
    expect(saver.open()).toBe(true);

    saver.close();
    expect(saver.open()).toBe(false);
    wait(5 * MINUTE);
    expect(saver.open()).toBe(true);
  });

  it.each(['pointerdown', 'pointermove', 'keydown', 'wheel', 'input'])(
    'waits the whole time again after a %s, even one the page stops',
    (type) => {
      const saver = render();
      const field = document.body.appendChild(document.createElement('input'));
      field.addEventListener(type, (event) => event.stopPropagation());

      wait(4 * MINUTE);
      act(() => void field.dispatchEvent(new Event(type, { bubbles: true })));
      wait(4 * MINUTE);
      expect(saver.open()).toBe(false);
      wait(MINUTE);
      expect(saver.open()).toBe(true);
      field.remove();
    },
  );

  it.each([KEEP_SCREEN_ON_KEY, SCREEN_SAVER_KEY])('never starts with %s off', (key) => {
    localStorage.removeItem(key);
    const saver = render();

    wait(24 * 60 * MINUTE);

    expect(saver.open()).toBe(false);
  });

  it('follows the chosen time at once, without waiting for more activity', () => {
    localStorage.setItem(SCREEN_SAVER_DELAY_KEY, '240');
    const saver = render();
    const setting = renderHook(useScreenSaverDelay);

    act(() => setting.result.current.setDelay('1'));
    wait(MINUTE);

    expect(saver.open()).toBe(true);
  });

  it('waits the whole time again when the page was hidden meanwhile', () => {
    const page = stubWakeLock();
    const saver = render();

    act(() => page.hide());
    wait(60 * MINUTE);
    expect(saver.open()).toBe(false);

    act(() => page.show());
    wait(5 * MINUTE - 1);
    expect(saver.open()).toBe(false);
    wait(1);
    expect(saver.open()).toBe(true);
  });

  it('shows a preview with everything off, and stays closed after it', () => {
    localStorage.clear();
    const saver = render();

    act(() => void previewScreenSaver());
    expect(saver.open()).toBe(true);

    saver.close();
    wait(60 * MINUTE);
    expect(saver.open()).toBe(false);
  });
});
