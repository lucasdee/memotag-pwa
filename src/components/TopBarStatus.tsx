import type { FC } from 'react';
import { Box, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { SHOW_BATTERY_KEY, SHOW_CLOCK_KEY, useStoredFlag } from '../hooks/useStoredFlag';
import { useBatteryLevel } from '../hooks/useBatteryLevel';
import { useNow } from '../hooks/useNow';
import { formatClock } from '../utils/format';
import BatteryLevel from './BatteryLevel';

/**
 * The top bar's column with the battery level above the date and time, each shown when turned
 * on in Settings > Local. Nothing when both are off.
 */
const TopBarStatus: FC = () => {
  // Re-renders the date when the language changes.
  useTranslation();
  const [showClock] = useStoredFlag(SHOW_CLOCK_KEY);
  const [showBattery] = useStoredFlag(SHOW_BATTERY_KEY);
  const battery = useBatteryLevel(showBattery);
  const now = useNow(showClock);

  if (!showClock && !battery) return null;

  return (
    <Stack sx={{ alignItems: 'flex-end', typography: 'caption', lineHeight: 1.2 }}>
      {battery && <BatteryLevel battery={battery} />}
      {showClock && (
        <Box component='time' dateTime={now.toISOString()} sx={{ whiteSpace: 'nowrap' }}>
          {formatClock(now)}
        </Box>
      )}
    </Stack>
  );
};

export default TopBarStatus;
