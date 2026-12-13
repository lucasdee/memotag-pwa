import { createElement, useEffect, useState, type FC } from 'react';
import { Box, Stack, Typography, useMediaQuery } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { SHOW_BATTERY_KEY, SHOW_CLOCK_KEY, useStoredFlag } from '../hooks/useStoredFlag';
import { useBatteryLevel } from '../hooks/useBatteryLevel';
import { formatClock } from '../utils/format';
import { batteryIcon } from './batteryIcon';

/** The current time, updated at every full minute. */
const useNow = (enabled: boolean) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60_000 - (current.getTime() % 60_000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [enabled]);

  return now;
};

/**
 * The top bar's column with the battery level (on phones and tablets) above the date and time,
 * each shown when turned on in Settings > Local. Nothing when both are off.
 */
const TopBarStatus: FC = () => {
  // Re-renders the date when the language changes.
  const { t } = useTranslation();
  const [showClock] = useStoredFlag(SHOW_CLOCK_KEY);
  const [showBattery] = useStoredFlag(SHOW_BATTERY_KEY);
  // Phones and tablets, held either way: their main pointer is a finger. Laptops on battery,
  // which Chromium reports too, have a mouse or touchpad.
  const isMobile = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const battery = useBatteryLevel(isMobile && showBattery);
  const now = useNow(showClock);

  if (!showClock && !battery) return null;

  return (
    <Stack sx={{ alignItems: 'flex-end', lineHeight: 1.2 }}>
      {battery && (
        <Box
          role='img'
          aria-label={t(battery.charging ? 'topBar.batteryCharging' : 'topBar.battery', {
            level: battery.level,
          })}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}
        >
          {/* The icons are module constants, so picking one each render doesn't remount it. */}
          {createElement(batteryIcon(battery.level, battery.charging), {
            'aria-hidden': true,
            sx: { fontSize: 16 },
          })}
          <Typography variant='caption' aria-hidden sx={{ lineHeight: 'inherit' }}>
            {t('topBar.batteryLevel', { level: battery.level })}
          </Typography>
        </Box>
      )}
      {showClock && (
        <Typography
          variant='caption'
          component='time'
          dateTime={now.toISOString()}
          sx={{ lineHeight: 'inherit', whiteSpace: 'nowrap' }}
        >
          {formatClock(now)}
        </Typography>
      )}
    </Stack>
  );
};

export default TopBarStatus;
