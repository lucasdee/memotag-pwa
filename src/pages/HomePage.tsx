import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Alert, Button, Stack, Typography } from '@mui/material';
import CenteredCard from '../components/CenteredCard';
import { useAuth } from '../auth/useAuth';

const HomePage: FC = () => {
  const { signedOutBy } = useAuth();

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
        <Button component={RouterLink} to='/register' variant='outlined' size='large'>
          Register
        </Button>
      </Stack>
    </CenteredCard>
  );
};

export default HomePage;
