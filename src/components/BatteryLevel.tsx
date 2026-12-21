import { createElement, type FC } from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { BatteryState } from '../hooks/useBatteryLevel';
import { batteryIcon } from './batteryIcon';

/** The battery's charge: an icon and the percentage, as large as the text around them. */
const BatteryLevel: FC<{ battery: BatteryState }> = ({ battery: { level, charging } }) => {
  const { t } = useTranslation();

  return (
    <Box
      role='img'
      aria-label={t(charging ? 'topBar.batteryCharging' : 'topBar.battery', { level })}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}
    >
      {/* The icons are module constants, so picking one each render doesn't remount it. */}
      {createElement(batteryIcon(level, charging), {
        'aria-hidden': true,
        sx: { fontSize: 'calc(4em / 3)' },
      })}
      <span aria-hidden>{t('topBar.batteryLevel', { level })}</span>
    </Box>
  );
};

export default BatteryLevel;
