import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { GROUP_BY_CATEGORY_KEY, SHOW_CLOCK_KEY, useStoredFlag } from '../useStoredFlag';

afterEach(() => vi.restoreAllMocks());

describe('useStoredFlag', () => {
  it('is off until turned on', () => {
    const { result } = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));

    expect(result.current[0]).toBe(false);
  });

  it('can be on until turned off', () => {
    const { result } = renderHook(() => useStoredFlag(GROUP_BY_CATEGORY_KEY, true));
    expect(result.current[0]).toBe(true);

    act(() => result.current[1](false));

    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem(GROUP_BY_CATEGORY_KEY)).toBe('off');
  });

  it('starts from the stored value', () => {
    localStorage.setItem(SHOW_CLOCK_KEY, 'on');

    const { result } = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));

    expect(result.current[0]).toBe(true);
  });

  it('stores a change and tells every component using the key', () => {
    const setting = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));
    const bar = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));

    act(() => setting.result.current[1](true));
    expect(bar.result.current[0]).toBe(true);
    expect(localStorage.getItem(SHOW_CLOCK_KEY)).toBe('on');

    act(() => setting.result.current[1](false));
    expect(bar.result.current[0]).toBe(false);
    expect(localStorage.getItem(SHOW_CLOCK_KEY)).toBe('off');
  });

  it('still switches, for every component, where storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const setting = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));
    const bar = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));

    act(() => setting.result.current[1](true));

    expect(setting.result.current[0]).toBe(true);
    expect(bar.result.current[0]).toBe(true);
  });
});
