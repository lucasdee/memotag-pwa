import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { EDITOR_MODE_KEY, useEditorMode } from '../useEditorMode';

describe('useEditorMode', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts formatted', () => {
    const { result } = renderHook(() => useEditorMode());

    expect(result.current[0]).toBe('formatted');
  });

  it('starts in the mode chosen last on this device', () => {
    localStorage.setItem(EDITOR_MODE_KEY, 'markdown');

    const { result } = renderHook(() => useEditorMode());

    expect(result.current[0]).toBe('markdown');
  });

  it('ignores a stored value that is not a mode', () => {
    localStorage.setItem(EDITOR_MODE_KEY, 'html');

    const { result } = renderHook(() => useEditorMode());

    expect(result.current[0]).toBe('formatted');
  });

  it('remembers the chosen mode', () => {
    const { result } = renderHook(() => useEditorMode());

    act(() => result.current[1]('markdown'));

    expect(result.current[0]).toBe('markdown');
    expect(localStorage.getItem(EDITOR_MODE_KEY)).toBe('markdown');
  });

  it('still switches when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const { result } = renderHook(() => useEditorMode());
    expect(result.current[0]).toBe('formatted');

    act(() => result.current[1]('markdown'));
    expect(result.current[0]).toBe('markdown');
  });
});
