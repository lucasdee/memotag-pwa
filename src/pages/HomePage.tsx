import { useId, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Alert, Button, Stack, Typography } from '@mui/material';
import CenteredCard from '../components/CenteredCard';
import { useAuth } from '../auth/useAuth';
import { useRegistrationEnabled } from '../hooks/useSystemSettings';

const HomePage: FC = () => {
  const { signedOutBy } = useAuth();
  const registrationEnabled = useRegistrationEnabled();
  const registrationClosedId = useId();

  return (
    <CenteredCard title='Memotag'>
      <Typography color='text.secondary' sx={{ mb: 3 }}>
        Write memos in markdown, tag them, and share them with others.
      </Typography>
      <Stack spacing={2}>
        {signedOutBy === 'deleted' && (
          <Alert severity='info'>Your account and your memos have been deleted.</Alert>
        )}
        <Button component={RouterLink} to='/login' variant='contained' size='large'>
          Log in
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
          Register
        </Button>
        {!registrationEnabled && (
          <Typography
            id={registrationClosedId}
            variant='body2'
            color='text.secondary'
            sx={{ textAlign: 'center' }}
          >
            Registration is turned off.
          </Typography>
        )}
      </Stack>
    </CenteredCard>
  );
};

export default HomePage;
