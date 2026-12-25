import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { Box, GlobalStyles, Stack } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { yellow } from '@mui/material/colors';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTranslation } from 'react-i18next';
import { useBatteryLevel } from '../hooks/useBatteryLevel';
import { useNow } from '../hooks/useNow';
import { speechSupported, useScreenSaver, useScreenSaverBrightness } from '../hooks/useScreenSaver';
import {
  SCREEN_SAVER_BEST_EXACT_KEY,
  SCREEN_SAVER_BEST_KEY,
  SCREEN_SAVER_BOUNCE_KEY,
  SCREEN_SAVER_EXACT_KEY,
  SCREEN_SAVER_FEWEST_EXACT_KEY,
  SCREEN_SAVER_FEWEST_KEY,
  SCREEN_SAVER_SHOW_BEST_KEY,
  SCREEN_SAVER_SPEAK_KEY,
  useStoredFlag,
} from '../hooks/useStoredFlag';
import { currentLanguage } from '../i18n/i18n';
import { formattingLocale } from '../i18n/languagePreference';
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

/** Out of sight, for screen readers only. */
const HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

/** A count stored on this device: a whole number from 0 up, and undefined for anything else. */
const readCount = (key: string) => {
  const value = Number.parseInt(readStored(key) ?? '', 10);
  return value >= 0 ? value : undefined;
};

/** The bouncing logo's score since the screen saver opened. */
type Score = {
  corners: number;
  /** The bounces since the last corner hit, or since the screen saver opened. */
  bounces: number;
  /** The bounces before the last corner hit, which it is read out with. */
  previous: number;
  /** The fewest bounces between two corner hits, none before the second. */
  fewest?: number;
};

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
  /** The bouncing logo's score since the screen saver opened. */
  score: Score;
  /** Whether only exact corner hits count, which have records of their own. */
  exact: boolean;
  /** The brightness chosen, from 0.1 to 1, that they dim back to. */
  opacity: number;
};

/**
 * The bouncing logo's count of corner hits, which lights up when it goes up, and the bounces since
 * the last one. Under them, if they are turned on, the records on this device, which light up
 * when beaten: the fewest bounces between two corner hits and the most corner hits. Screen
 * readers announce corner hits as they come, and the device can say them out loud.
 */
const CornerCount: FC<CountProps> = ({ score, exact, opacity }) => {
  const { corners, bounces, previous, fewest } = score;
  const { t } = useTranslation();
  const [showBest] = useStoredFlag(SCREEN_SAVER_SHOW_BEST_KEY, true);
  const [speak] = useStoredFlag(SCREEN_SAVER_SPEAK_KEY);
  const bestKey = exact ? SCREEN_SAVER_BEST_EXACT_KEY : SCREEN_SAVER_BEST_KEY;
  const fewestKey = exact ? SCREEN_SAVER_FEWEST_EXACT_KEY : SCREEN_SAVER_FEWEST_KEY;
  // The records before this screen saver: anything else stored counts as none.
  const [before] = useState(() => readCount(bestKey) ?? 0);
  const [fewestBefore] = useState(() => readCount(fewestKey));
  const best = Math.max(before, corners);
  const fewer = fewest !== undefined && (fewestBefore === undefined || fewest < fewestBefore);
  const fewestShown = fewer ? fewest : fewestBefore;
  const cornerHits = (count: number) => t('screenSaver.corners', { count });
  const bounceCount = (count: number) => t('screenSaver.bounceCount', { count });
  const counts = { corners: cornerHits(corners), bounces: bounceCount(bounces) };
  const announcement =
    corners > 0
      ? t('screenSaver.announcement', {
          corners: cornerHits(corners),
          bounces: bounceCount(previous),
        })
      : '';

  useEffect(() => {
    if (!speak || !announcement || !speechSupported()) return;
    const utterance = new SpeechSynthesisUtterance(announcement);
    // The browser's tag for the app's language, so en-GB picks a British voice.
    utterance.lang = formattingLocale(currentLanguage(), navigator.languages);
    speechSynthesis.speak(utterance);
    // Not over the app once the screen saver closes.
    return () => speechSynthesis.cancel();
  }, [speak, announcement]);

  useEffect(() => {
    if (corners > before) writeStored(bestKey, String(corners));
  }, [corners, before, bestKey]);

  useEffect(() => {
    if (fewer) writeStored(fewestKey, String(fewest));
  }, [fewer, fewest, fewestKey]);

  return (
    <>
      {/* Keyed, so it lights up again with every change. */}
      <Box
        key={`count${corners}`}
        role='img'
        aria-label={
          corners > 0
            ? t('screenSaver.countLabel', counts)
            : t('screenSaver.countLabelStart', counts)
        }
        sx={{ ...BIG, ...dimmed(corners > 0, opacity) }}
      >
        {t('screenSaver.count', { value: corners })}
      </Box>
      {/* Never lit up, as it changes every few seconds. The count's name already says it. */}
      <Box aria-hidden sx={{ opacity }}>
        {t('screenSaver.bounces', { value: bounces })}
      </Box>
      {showBest && fewestShown !== undefined && (
        <Box key={`fewest${fewestShown}`} sx={dimmed(fewer, opacity)}>
          {t('screenSaver.fewest', { value: fewestShown })}
        </Box>
      )}
      {showBest && (
        <Box key={`best${best}`} sx={dimmed(best > before, opacity)}>
          {t('screenSaver.best', { value: best })}
        </Box>
      )}
      {/* There from the start: screen readers read out a change, not what a new region says. */}
      <Box role='status' sx={HIDDEN}>
        {announcement}
      </Box>
    </>
  );
};

const Screen: FC<Props & { onClose: () => void }> = ({ updateReady, onClose }) => {
  const { t } = useTranslation();
  const [bounce] = useStoredFlag(SCREEN_SAVER_BOUNCE_KEY);
  const [exact] = useStoredFlag(SCREEN_SAVER_EXACT_KEY);
  const [brightness] = useScreenSaverBrightness();
  const opacity = brightness / 100;
  const [score, setScore] = useState<Score>({ corners: 0, bounces: 0, previous: 0 });
  const countCorner = useCallback(
    () =>
      setScore(({ corners, bounces, fewest }) => ({
        corners: corners + 1,
        bounces: 0,
        previous: bounces,
        // The stretch before the first corner hit starts at a random spot, so it isn't a record.
        fewest: corners > 0 ? Math.min(fewest ?? bounces, bounces) : fewest,
      })),
    [],
  );
  const countBounce = useCallback(
    () => setScore((score) => ({ ...score, bounces: score.bounces + 1 })),
    [],
  );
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
          <CornerCount score={score} exact={exact} opacity={opacity} />
        ) : (
          <Clock updateReady={updateReady} />
        )}
      </Stack>
      {bounce && (
        <BouncingLogo
          exact={exact}
          opacity={opacity}
          onCorner={countCorner}
          onBounce={countBounce}
        />
      )}
    </Box>
  );
};

/**
 * The screen saver: the logo, time, date and battery level, dimmed on a black screen, moving
 * every minute to a random spot. In its bouncing mode, the logo bounces across the screen
 * instead, and the counts of its corner hits and bounces move every minute in the same way. It
 * starts after a time without activity (useScreenSaver) and closes on a click, a key or
 * Android's Back button. Not an MUI Modal, whose focus trap would compete with that of a dialog
 * left open underneath. Render it once.
 */
const ScreenSaver: FC<Props> = ({ updateReady }) => {
  const [open, close] = useScreenSaver();
  return open && <Screen updateReady={updateReady} onClose={close} />;
};

export default ScreenSaver;
