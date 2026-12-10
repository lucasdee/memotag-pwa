import { useId, type FC } from 'react';
import { Stack, Typography } from '@mui/material';
import ThemeSwitch from '../components/ThemeSwitch';
import { useThemePreference } from '../theme/useThemePreference';

/** The Settings page's Local tab: settings kept in this browser, such as the theme. */
const LocalSettingsPage: FC = () => {
  const { preference, setPreference } = useThemePreference();
  const themeLabelId = useId();

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        These settings apply to this device only.
      </Typography>
      <Stack spacing={1}>
        <Typography id={themeLabelId} variant='body2' color='text.secondary'>
          Theme
        </Typography>
        <ThemeSwitch value={preference} onChange={setPreference} labelledBy={themeLabelId} />
      </Stack>
    </Stack>
  );
};

export default LocalSettingsPage;
