import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { Box, GlobalStyles, Stack } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { yellow } from '@mui/material/colors';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTranslation } from 'react-i18next';
import { useBatteryLevel } from '../hooks/useBatteryLevel';
import { useNow } from '../hooks/useNow';
import { useScreenSaver, useScreenSaverBrightness } from '../hooks/useScreenSaver';
import {
  SCREEN_SAVER_BEST_EXACT_KEY,
  SCREEN_SAVER_BEST_KEY,
  SCREEN_SAVER_BOUNCE_KEY,
  SCREEN_SAVER_EXACT_KEY,
  SCREEN_SAVER_SHOW_BEST_KEY,
  useStoredFlag,
} from '../hooks/useStoredFlag';
import { formatDay, formatTime } from '../utils/format';
import { readStored, writeStored } from '../utils/storage';
import BatteryLevel from './BatteryLevel';
import BouncingLogo from './BouncingLogo';

declare global {
  interface Window {
    /** Reports Android's Back button (Chromium only, and not in TypeScript's DOM types). */
    CloseWatcher?: new () => EventTarget & { destroy: () => void };
  }
}

/** The farthest the content moves from the centre, in percent of the screen's width or height. */
const SHIFT = 8;

/** The least a move goes along each axis, as a share of SHIFT: every move goes both ways. */
const MIN_STEP = 0.5;

/**
 * A random offset along one axis, from -1 to 1 (times SHIFT), at least MIN_STEP away from
 * `from`. Moving to one every minute, the content leaves no pixel of an OLED screen lit for long.
 */
const nextOffset = (from: number) => {
  let next: number;
  do next = Math.random() * 2 - 1;
  while (Math.abs(next - from) < MIN_STEP);
  return next;
};

/** The size of the clock, and of the bouncing logo's count. */
const BIG = { fontSize: 'min(16vw, 28vh)', fontWeight: 300, lineHeight: 1 };

/**
 * Lights a number up, then dims it again: without a `to`, an animation ends at the element's own
 * opacity, the brightness chosen. At full brightness, the glow still lights it up.
 */
const flash = keyframes`
  from { opacity: 1; text-shadow: 0 0 0.2em #fff; }
`;

/** Dimmed to `opacity`, and lit up for a moment when `lit`: less light wears the screen less. */
const dimmed = (lit: boolean, opacity: number) => ({
  opacity,
  animation: lit ? `${flash} 1.5s ease-out` : 'none',
});

type Props = {
  /** Whether a new version of the app waits for a reload. */
  updateReady: boolean;
};

/** The normal screen saver's content: the logo, time, date and battery level, and any update. */
const Clock: FC<Props> = ({ updateReady }) => {
  const { t } = useTranslation();
  const now = useNow();
  const battery = useBatteryLevel(true);

  return (
    <>
      <Box
        component='img'
        src='/logo.svg'
        alt={t('common.appName')}
        sx={{ height: '1.75em', aspectRatio: '2807 / 512' }}
      />
      <Box component='time' dateTime={now.toISOString()} sx={{ ...BIG, whiteSpace: 'nowrap' }}>
        {formatTime(now)}
      </Box>
      <div>{formatDay(now)}</div>
      {battery && <BatteryLevel battery={battery} />}
      {updateReady && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            mt: '0.75em',
            px: 1,
            py: 0.5,
            border: 1,
            borderRadius: 1,
            // The logo's yellow.
            color: yellow[600],
          }}
        >
          <RefreshIcon aria-hidden sx={{ fontSize: 'calc(4em / 3)' }} />
          {t('screenSaver.updateAvailable')}
        </Box>
      )}
    </>
  );
};

type CountProps = {
  /** How many corners the logo has hit since the screen saver opened. */
  count: number;
  /** Whether only exact corner hits count, which have a best score of their own. */
  exact: boolean;
  /** The brightness chosen, from 0.1 to 1, that they dim back to. */
  opacity: number;
};

/**
 * The bouncing logo's count of corner hits, which lights up when it goes up, and the best count
 * on this device, which lights up when beaten, if it is turned on.
 */
const CornerCount: FC<CountProps> = ({ count, exact, opacity }) => {
  const { t } = useTranslation();
  const [showBest] = useStoredFlag(SCREEN_SAVER_SHOW_BEST_KEY, true);
  const bestKey = exact ? SCREEN_SAVER_BEST_EXACT_KEY : SCREEN_SAVER_BEST_KEY;
  // The best before this screen saver: anything else stored counts as none.
  const [before] = useState(() => Math.max(Number.parseInt(readStored(bestKey) ?? '', 10) || 0, 0));
  const best = Math.max(before, count);

  useEffect(() => {
    if (count > before) writeStored(bestKey, String(count));
  }, [count, before, bestKey]);

  return (
    <>
      {/* Keyed, so it lights up again with every change. */}
      <Box
        key={`count${count}`}
        role='img'
        aria-label={t('screenSaver.corners', { count })}
        sx={{ ...BIG, ...dimmed(count > 0, opacity) }}
      >
        {t('screenSaver.count', { value: count })}
      </Box>
      {showBest && (
        <Box key={`best${best}`} sx={dimmed(best > before, opacity)}>
          {t('screenSaver.best', { value: best })}
        </Box>
      )}
    </>
  );
};

const Screen: FC<Props & { onClose: () => void }> = ({ updateReady, onClose }) => {
  const { t } = useTranslation();
  const [bounce] = useStoredFlag(SCREEN_SAVER_BOUNCE_KEY);
  const [exact] = useStoredFlag(SCREEN_SAVER_EXACT_KEY);
  const [brightness] = useScreenSaverBrightness();
  const opacity = brightness / 100;
  const [corners, setCorners] = useState(0);
  const countCorner = useCallback(() => setCorners((count) => count + 1), []);
  const root = useRef<HTMLDivElement>(null);
  // From the centre.
  const [[x, y], setSpot] = useState([0, 0]);

  useEffect(() => {
    const timer = setInterval(
      () => setSpot(([fromX, fromY]) => [nextOffset(fromX), nextOffset(fromY)]),
      60_000,
    );
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Taking the focus also closes a phone's keyboard, which would stay over the screen saver.
    const focused = document.activeElement;
    root.current?.focus();
    // On the window, as a dialog left open underneath takes the focus back. The key only closes
    // the screen saver: it must not type into the page, or close that dialog. So it closes once
    // the key is released, or the repeats of a key held down would still reach the page.
    let pressed = false;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      // Not a key held down since before it opened, such as the Enter that pressed Preview.
      if (event.type === 'keydown') pressed ||= !event.repeat;
      else if (pressed) onClose();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('keyup', onKey, { capture: true });
    // Without it, Back would leave the page underneath and keep the screen saver.
    const back = window.CloseWatcher && new window.CloseWatcher();
    back?.addEventListener('close', onClose);

    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('keyup', onKey, { capture: true });
      back?.destroy();
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <Box
      ref={root}
      role='dialog'
      aria-modal
      aria-label={t('screenSaver.label')}
      tabIndex={-1}
      onClick={onClose}
      sx={{
        position: 'fixed',
        inset: 0,
        // Above everything: dialogs, notices, and tooltips, which are the highest.
        zIndex: (theme) => theme.zIndex.tooltip + 1,
        display: 'grid',
        placeItems: 'center',
        bgcolor: '#000',
        color: '#fff',
        cursor: 'none',
        outline: 'none',
      }}
    >
      {/* A fixed element doesn't cover the page's scrollbar. */}
      <GlobalStyles styles={{ html: { overflow: 'hidden' } }} />
      <Stack
        useFlexGap
        spacing='0.5em'
        style={{ transform: `translate(${x * SHIFT}vw, ${y * SHIFT}vh)` }}
        sx={{
          alignItems: 'center',
          textAlign: 'center',
          // Leaves 16 px at every side, however far it has moved.
          maxWidth: `calc(${100 - 2 * SHIFT}vw - 32px)`,
          fontSize: 'clamp(16px, min(5vw, 5vh), 32px)',
          lineHeight: 1.2,
          // Dimmed to the brightness chosen: less light wears the screen less, and is easier on
          // the eyes at night. The count dims itself, so it can light up.
          opacity: bounce ? 1 : opacity,
          transition: 'transform 1s ease-in-out',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        {bounce ? (
          <CornerCount count={corners} exact={exact} opacity={opacity} />
        ) : (
          <Clock updateReady={updateReady} />
        )}
      </Stack>
      {bounce && <BouncingLogo exact={exact} opacity={opacity} onCorner={countCorner} />}
    </Box>
  );
};

/**
 * The screen saver: the logo, time, date and battery level, dimmed on a black screen, moving
 * every minute to a random spot. In its bouncing mode, the logo bounces across the screen
 * instead, and the count of its corner hits moves every minute in the same way. It starts after
 * a time without activity (useScreenSaver) and closes on a click, a key or Android's Back
 * button. Not an MUI Modal, whose focus trap would compete with that of a dialog left open
 * underneath. Render it once.
 */
const ScreenSaver: FC<Props> = ({ updateReady }) => {
  const [open, close] = useScreenSaver();
  return open && <Screen updateReady={updateReady} onClose={close} />;
};

export default ScreenSaver;
