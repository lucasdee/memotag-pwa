import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SHOW_CLOCK_KEY, useStoredFlag } from '../useStoredFlag';

describe('useStoredFlag', () => {
  it('is off until turned on', () => {
    const { result } = renderHook(() => useStoredFlag(SHOW_CLOCK_KEY));

    expect(result.current[0]).toBe(false);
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
});
