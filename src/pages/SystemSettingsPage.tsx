import { useId, useState, type FC } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/errors';
import { useSystemSettingsQuery, useUpdateSystemSettings } from '../hooks/useSystemSettings';
import type { SystemSettings } from '../api/types';

/**
 * The Settings page's System tab: settings for everyone, such as whether new users may
 * register. Every user sees them; only admins (global role ADMIN) can change them.
 */
const SystemSettingsPage: FC = () => {
  const { user } = useAuth();
  const { data, isPending, isError, error, refetch, isRefetching } = useSystemSettingsQuery();
  const update = useUpdateSystemSettings();
  // What the admin just chose, and the settings they chose it in. React Query reports a
  // mutation a moment after it starts, so showing its value would flick the switch back
  // first. The choice is shown until other settings arrive (the saved ones) or it fails.
  const [choice, setChoice] = useState<{ registrationEnabled: boolean; in: SystemSettings }>();
  const registrationHelpId = useId();
  // Only decides what the page offers: the API checks the role again.
  const isAdmin = user?.role === 'ADMIN';

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress aria-label='Loading system settings' />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert
        severity='error'
        action={
          <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
            Retry
          </Button>
        }
      >
        Could not load the system settings. {errorMessage(error)}
      </Alert>
    );
  }

  const registrationEnabled =
    choice?.in === data ? choice.registrationEnabled : data.registrationEnabled;

  const changeRegistration = (checked: boolean) => {
    setChoice({ registrationEnabled: checked, in: data });
    update.mutate({ registrationEnabled: checked }, { onError: () => setChoice(undefined) });
  };

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {isAdmin
          ? 'These settings apply to everyone who uses Memotag.'
          : 'These settings apply to everyone who uses Memotag. Only administrators can change them.'}
      </Typography>
      {update.isError && (
        <Alert severity='error'>Could not save the change. {errorMessage(update.error)}</Alert>
      )}
      <Stack spacing={0.5}>
        <FormControlLabel
          label='Allow new users to register'
          control={
            <Switch
              checked={registrationEnabled}
              disabled={!isAdmin || update.isPending}
              onChange={(_event, checked) => changeRegistration(checked)}
              slotProps={{ input: { 'aria-describedby': registrationHelpId } }}
            />
          }
        />
        <Typography id={registrationHelpId} variant='caption' color='text.secondary'>
          When this is off, registering is greyed out and only existing users can log in.
        </Typography>
      </Stack>
    </Stack>
  );
};

export default SystemSettingsPage;
