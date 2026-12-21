import { useState, type FC } from 'react';
import { Alert, Box, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import GlobalRoles from '../components/GlobalRoles';
import RetryButton from '../components/RetryButton';
import SwitchSetting from '../components/SwitchSetting';
import { errorMessage } from '../api/errors';
import { useSystemSettingsQuery, useUpdateSystemSettings } from '../hooks/useSystemSettings';
import type { SystemSettings, SystemSettingsUpdateRequest } from '../api/types';

/**
 * The Settings page's System tab: settings for everyone, such as whether new users may
 * register. Every user sees them; only admins (global role ADMIN) can change them, and only
 * admins see the users' global roles below them.
 */
const SystemSettingsPage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { data, isPending, isError, error, refetch, isRefetching } = useSystemSettingsQuery();
  const update = useUpdateSystemSettings();
  // What the admin just changed, and the settings they changed it in. React Query reports a
  // mutation a moment after it starts, so showing its value would flick the control back
  // first. The change is shown until other settings arrive (the saved ones) or it fails.
  const [choice, setChoice] = useState<{
    changes: SystemSettingsUpdateRequest;
    in: SystemSettings;
  }>();
  // Only decides what the page offers: the API checks the role again.
  const isAdmin = user?.role === 'ADMIN';

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress aria-label={t('systemSettings.loading')} />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
        {t('systemSettings.loadFailed', { error: errorMessage(error) })}
      </Alert>
    );
  }

  const settings = choice?.in === data ? { ...data, ...choice.changes } : data;

  const change = (changes: SystemSettingsUpdateRequest) => {
    setChoice({ changes, in: data });
    update.mutate(changes, { onError: () => setChoice(undefined) });
  };

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {t('systemSettings.intro')}
        {!isAdmin && ` ${t('systemSettings.adminsOnly')}`}
      </Typography>
      {update.isError && (
        <Alert severity='error'>
          {t('systemSettings.saveFailed', { error: errorMessage(update.error) })}
        </Alert>
      )}
      <SwitchSetting
        label={t('systemSettings.allowRegistration')}
        help={t('systemSettings.allowRegistrationHelp')}
        checked={settings.registrationEnabled}
        onChange={(registrationEnabled) => change({ registrationEnabled })}
        disabled={!isAdmin || update.isPending}
      />
      <SwitchSetting
        label={t('systemSettings.requireEmailConfirmation')}
        help={t('systemSettings.requireEmailConfirmationHelp')}
        checked={settings.emailVerificationRequired}
        onChange={(emailVerificationRequired) => change({ emailVerificationRequired })}
        disabled={!isAdmin || update.isPending}
      />
      {isAdmin && (
        <>
          <Divider />
          <GlobalRoles />
        </>
      )}
    </Stack>
  );
};

export default SystemSettingsPage;
