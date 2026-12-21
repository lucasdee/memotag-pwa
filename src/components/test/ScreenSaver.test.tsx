import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ScreenSaver from '../ScreenSaver';
import { previewScreenSaver } from '../../hooks/useScreenSaver';
import { stubBattery, unstubBattery } from '../../test/battery';

const saver = () => screen.queryByRole('dialog', { name: 'Screen saver' });

/** Shows the screen saver over a page with a text field that has the focus. */
const open = async ({ updateReady = false } = {}) => {
  const onKeyDown = vi.fn();
  render(
    <>
      <input aria-label='Page' onKeyDown={onKeyDown} />
      <ScreenSaver updateReady={updateReady} />
    </>,
  );
  const field = screen.getByLabelText('Page');
  field.focus();
  // Async, so the battery's answer arrives too.
  await act(async () => void previewScreenSaver());
  return { field, onKeyDown };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  unstubBattery();
});

describe('ScreenSaver', () => {
  it('shows the logo, time, date and battery level', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 14, 5) });
    stubBattery(0.82);
    await open();

    const content = within(saver()!);
    expect(content.getByRole('img', { name: 'Memotag' })).toHaveAttribute('src', '/logo.svg');
    expect(content.getByText(/^2:05\sPM$/)).toBeInTheDocument();
    expect(content.getByText('Monday, December 21')).toBeInTheDocument();
    expect(content.getByRole('img', { name: 'Battery 82%' })).toBeInTheDocument();
    expect(content.queryByText('Update available')).not.toBeInTheDocument();
  });

  it('leaves the battery out where the browser doesn’t report it', async () => {
    await open();

    expect(within(saver()!).queryByRole('img', { name: /Battery/ })).not.toBeInTheDocument();
  });

  it('says when a new version is ready', async () => {
    await open({ updateReady: true });

    expect(within(saver()!).getByText('Update available')).toBeInTheDocument();
  });

  it('moves every minute, through nine spots', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 14, 5) });
    await open();
    const spot = () => saver()!.querySelector<HTMLElement>('.MuiStack-root')!.style.transform;

    const spots = [spot()];
    for (let minute = 1; minute < 9; minute++) {
      act(() => vi.advanceTimersByTime(60_000));
      spots.push(spot());
    }

    expect(new Set(spots).size).toBe(9);
  });

  it('takes the focus, and gives it back when a click closes it', async () => {
    const { field } = await open();
    expect(saver()).toHaveFocus();

    fireEvent.click(saver()!);

    expect(saver()).not.toBeInTheDocument();
    expect(field).toHaveFocus();
  });

  it('closes on Android’s Back button, where the browser reports it', async () => {
    const watchers: EventTarget[] = [];
    const destroy = vi.fn();
    vi.stubGlobal(
      'CloseWatcher',
      class extends EventTarget {
        destroy = destroy;
        constructor() {
          super();
          watchers.push(this);
        }
      },
    );
    await open();

    act(() => void watchers[0].dispatchEvent(new Event('close')));

    expect(saver()).not.toBeInTheDocument();
    expect(watchers).toHaveLength(1);
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('closes on a key, which the page never gets', async () => {
    const { field, onKeyDown } = await open();
    // As a dialog left open underneath would.
    field.focus();

    // Held down since before the screen saver opened, such as the Enter that pressed Preview.
    fireEvent.keyDown(field, { key: 'Enter', repeat: true });
    fireEvent.keyUp(field, { key: 'Enter' });
    expect(saver()).toBeInTheDocument();

    // False: the default action, typing the letter, was prevented, however long it is held.
    expect(fireEvent.keyDown(field, { key: 'a' })).toBe(false);
    expect(fireEvent.keyDown(field, { key: 'a', repeat: true })).toBe(false);
    expect(saver()).toBeInTheDocument();
    fireEvent.keyUp(field, { key: 'a' });
    expect(saver()).not.toBeInTheDocument();
    expect(onKeyDown).not.toHaveBeenCalled();

    fireEvent.keyDown(field, { key: 'a' });
    expect(onKeyDown).toHaveBeenCalledOnce();
  });
});
