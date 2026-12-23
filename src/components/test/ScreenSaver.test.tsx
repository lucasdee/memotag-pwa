import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ScreenSaver from '../ScreenSaver';
import { previewScreenSaver } from '../../hooks/useScreenSaver';
import { stubBattery, unstubBattery } from '../../test/battery';
import {
  SCREEN_SAVER_BEST_EXACT_KEY,
  SCREEN_SAVER_BEST_KEY,
  SCREEN_SAVER_BOUNCE_KEY,
  SCREEN_SAVER_BRIGHTNESS_KEY,
  SCREEN_SAVER_EXACT_KEY,
  SCREEN_SAVER_SHOW_BEST_KEY,
} from '../../hooks/useStoredFlag';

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

  it.each([
    ['60% unless chosen', null, '0.6'],
    ['60% for a value not offered', '7', '0.6'],
    ['the brightness chosen', '30', '0.3'],
  ])('dims its content to %s', async (_, stored, opacity) => {
    if (stored) localStorage.setItem(SCREEN_SAVER_BRIGHTNESS_KEY, stored);
    await open();

    expect(saver()!.querySelector('.MuiStack-root')).toHaveStyle({ opacity });
  });

  it('moves every minute to a random spot, both ways at once, never more than 8%', async () => {
    vi.useFakeTimers();
    await open();
    /** How far the content is from the centre: [percent of the width, percent of the height]. */
    const spot = () => {
      const { transform } = saver()!.querySelector<HTMLElement>('.MuiStack-root')!.style;
      return /^translate\((\S+)vw, (\S+)vh\)$/.exec(transform)!.slice(1).map(Number);
    };
    expect(spot()).toEqual([0, 0]);

    const spots = [spot()];
    for (let minute = 1; minute <= 50; minute++) {
      act(() => vi.advanceTimersByTime(59_999));
      expect(spot()).toEqual(spots.at(-1));
      act(() => vi.advanceTimersByTime(1));
      spots.push(spot());
    }

    spots.slice(1).forEach(([x, y], minute) => {
      const [fromX, fromY] = spots[minute];
      expect(Math.abs(x - fromX)).toBeGreaterThanOrEqual(4);
      expect(Math.abs(y - fromY)).toBeGreaterThanOrEqual(4);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(8);
    });
    // Random, not a pattern: no spot comes twice.
    expect(new Set(spots.map(String)).size).toBe(spots.length);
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

describe('ScreenSaver bouncing the logo', () => {
  // jsdom's window is 1024 × 768: the logo is a quarter of 768, and it moves 15% of 768 a second.
  const SIZE = 192;
  const ROOM = [1024 - SIZE, 768 - SIZE];

  /**
   * Opens the bouncing screen saver with the logo heading up and to the left at 45°, `left` and
   * `top` pixels from those edges, and makes animation frames run on the fake clock.
   */
  const bounce = async (left: number, top: number) => {
    localStorage.setItem(SCREEN_SAVER_BOUNCE_KEY, 'on');
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'].concat(
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ) as never,
    });
    // The angle (45°), heading left and up, and where it starts.
    const random = [0.5, 0.2, 0.2, left / ROOM[0], top / ROOM[1]];
    const real = Math.random;
    vi.spyOn(Math, 'random').mockImplementation(() => random.shift() ?? real());
    await open();
  };
  const logo = () => within(saver()!).getByRole('img', { name: 'Memotag' });
  const count = () => within(saver()!).getByRole('img', { name: /corner/ });
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  afterEach(() => vi.restoreAllMocks());

  it('bounces logo512.png across the screen instead of the clock, and counts a corner hit', async () => {
    await bounce(100, 100);

    expect(logo()).toHaveAttribute('src', '/logo512.png');
    expect(logo()).toHaveStyle({ width: `${SIZE}px`, transform: 'translate(100px, 100px)' });
    expect(saver()!.querySelector('time')).not.toBeInTheDocument();
    expect(count()).toHaveAccessibleName('0 corner hits');
    expect(count()).toHaveTextContent(/^0$/);

    // 100 px at 15% of 768 a second, at 45°, takes about 1.2 s.
    wait(1000);
    expect(count()).toHaveTextContent(/^0$/);
    wait(500);
    expect(count()).toHaveAccessibleName('1 corner hit');
    // Back off the corner, down and to the right.
    const [x, y] = /translate\((\S+)px, (\S+)px\)/.exec(logo().style.transform)!.slice(1);
    expect(Number(x)).toBeGreaterThan(0);
    expect(Number(y)).toBeGreaterThan(0);
  });

  it.each([
    ['counts', 'off', '1 corner hit'],
    ['doesn’t count', 'on', '0 corner hits'],
  ])('%s a hit 3 px off the corner with only exact hits counting %s', async (_, exact, counted) => {
    localStorage.setItem(SCREEN_SAVER_EXACT_KEY, exact);
    await bounce(100, 103);

    wait(3000);

    expect(count()).toHaveAccessibleName(counted);
  });

  it('shows the best score, and stores a new one, apart for exact hits', async () => {
    localStorage.setItem(SCREEN_SAVER_BEST_EXACT_KEY, '7');
    await bounce(100, 100);
    expect(within(saver()!).getByText('Best: 0')).toBeInTheDocument();

    wait(1500);

    expect(within(saver()!).getByText('Best: 1')).toBeInTheDocument();
    expect(localStorage.getItem(SCREEN_SAVER_BEST_KEY)).toBe('1');
    expect(localStorage.getItem(SCREEN_SAVER_BEST_EXACT_KEY)).toBe('7');
  });

  it('keeps a best score it doesn’t beat', async () => {
    localStorage.setItem(SCREEN_SAVER_BEST_KEY, '5');
    await bounce(100, 100);

    wait(1500);

    expect(count()).toHaveAccessibleName('1 corner hit');
    expect(within(saver()!).getByText('Best: 5')).toBeInTheDocument();
    expect(localStorage.getItem(SCREEN_SAVER_BEST_KEY)).toBe('5');
  });

  it('dims the logo, the count and the best score to the brightness chosen', async () => {
    localStorage.setItem(SCREEN_SAVER_BRIGHTNESS_KEY, '30');
    await bounce(100, 100);

    expect(logo()).toHaveStyle({ opacity: '0.3' });
    expect(count()).toHaveStyle({ opacity: '0.3' });
    expect(within(saver()!).getByText('Best: 0')).toHaveStyle({ opacity: '0.3' });
  });

  it('leaves the best score out when it is turned off', async () => {
    localStorage.setItem(SCREEN_SAVER_SHOW_BEST_KEY, 'off');
    await bounce(100, 100);

    expect(within(saver()!).queryByText(/Best/)).not.toBeInTheDocument();
  });
});
