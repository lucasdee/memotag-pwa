import { useId, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import CenteredCard from '../components/CenteredCard';
import { useAuth } from '../auth/useAuth';
import { useRegistrationEnabled } from '../hooks/useSystemSettings';

const HomePage: FC = () => {
  const { signedOutBy } = useAuth();
  const { t } = useTranslation();
  const registrationEnabled = useRegistrationEnabled();
  const registrationClosedId = useId();

  return (
    <CenteredCard title={t('common.appName')}>
      <Typography color='text.secondary' sx={{ mb: 3 }}>
        {t('home.tagline')}
      </Typography>
      <Stack spacing={2}>
        {signedOutBy === 'deleted' && <Alert severity='info'>{t('home.accountDeleted')}</Alert>}
        <Button component={RouterLink} to='/login' variant='contained' size='large'>
          {t('common.logIn')}
        </Button>
        {/* Greyed out rather than hidden while registration is closed, so it is clear
            that registering exists and why it isn't possible now. */}
        <Button
          component={RouterLink}
          to='/register'
          variant='outlined'
          size='large'
          disabled={!registrationEnabled}
          aria-describedby={registrationEnabled ? undefined : registrationClosedId}
        >
          {t('common.register')}
        </Button>
        {!registrationEnabled && (
          <Typography
            id={registrationClosedId}
            variant='body2'
            color='text.secondary'
            sx={{ textAlign: 'center' }}
          >
            {t('home.registrationOff')}
          </Typography>
        )}
      </Stack>
    </CenteredCard>
  );
};

export default HomePage;
