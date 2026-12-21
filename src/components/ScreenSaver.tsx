import { useEffect, useRef, type FC } from 'react';
import { Box, GlobalStyles, Stack } from '@mui/material';
import { yellow } from '@mui/material/colors';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTranslation } from 'react-i18next';
import { useBatteryLevel } from '../hooks/useBatteryLevel';
import { useNow } from '../hooks/useNow';
import { useScreenSaver } from '../hooks/useScreenSaver';
import { formatDay, formatTime } from '../utils/format';
import BatteryLevel from './BatteryLevel';

declare global {
  interface Window {
    /** Reports Android's Back button (Chromium only, and not in TypeScript's DOM types). */
    CloseWatcher?: new () => EventTarget & { destroy: () => void };
  }
}

/**
 * Where the content goes, a different spot every minute, so that no pixel of an OLED screen
 * stays lit: the centre and the ring around it, in SHIFT steps right and down. Each spot is
 * next to the one before, so the content never jumps far.
 */
const SPOTS = [
  [0, 0],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

/** One step, in percent of the screen's width or height. */
const SHIFT = 8;

type Props = {
  /** Whether a new version of the app waits for a reload. */
  updateReady: boolean;
};

const Screen: FC<Props & { onClose: () => void }> = ({ updateReady, onClose }) => {
  const { t } = useTranslation();
  const now = useNow();
  const battery = useBatteryLevel(true);
  const root = useRef<HTMLDivElement>(null);
  const [x, y] = SPOTS[Math.floor(now.getTime() / 60_000) % SPOTS.length];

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
          // Leaves 16 px at every side at the outermost spots.
          maxWidth: `calc(${100 - 2 * SHIFT}vw - 32px)`,
          fontSize: 'clamp(16px, min(5vw, 5vh), 32px)',
          lineHeight: 1.2,
          // Dimmed: less light wears the screen less, and is easier on the eyes at night.
          opacity: 0.6,
          transition: 'transform 1s ease-in-out',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        <Box
          component='img'
          src='/logo.svg'
          alt={t('common.appName')}
          sx={{ height: '1.75em', aspectRatio: '2480 / 512' }}
        />
        <Box
          component='time'
          dateTime={now.toISOString()}
          sx={{ fontSize: 'min(16vw, 28vh)', fontWeight: 300, lineHeight: 1, whiteSpace: 'nowrap' }}
        >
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
      </Stack>
    </Box>
  );
};

/**
 * The screen saver: the logo, time, date and battery level, dimmed on a black screen, moving
 * every minute. It starts after a time without activity (useScreenSaver) and closes on a click,
 * a key or Android's Back button. Not an MUI Modal, whose focus trap would compete with that of a dialog left open
 * underneath. Render it once.
 */
const ScreenSaver: FC<Props> = ({ updateReady }) => {
  const [open, close] = useScreenSaver();
  return open && <Screen updateReady={updateReady} onClose={close} />;
};

export default ScreenSaver;
