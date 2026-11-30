import { useId, useState, type FC, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import { Avatar, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material';
import { useAuth } from '../auth/useAuth';
import { formatDate } from '../utils/format';
import DeleteAccountDialog from '../components/DeleteAccountDialog';
import ThemeSwitch from '../components/ThemeSwitch';
import { useThemePreference } from '../theme/useThemePreference';

/** The signed-in user's account. Only rendered inside RequireAuth, so `user` is set. */
const ProfilePage: FC = () => {
  const { user } = useAuth();
  const { preference, setPreference } = useThemePreference();
  const [deleting, setDeleting] = useState(false);
  const themeLabelId = useId();
  if (!user) return null;

  const name = user.displayName || user.username;

  return (
    <Container maxWidth='sm' sx={{ py: 4 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack direction='row' spacing={2} sx={{ alignItems: 'center', mb: 3 }}>
          <Avatar sx={{ width: 56, height: 56 }}>{name[0].toUpperCase()}</Avatar>
          <div>
            <Typography variant='h5' component='h1'>
              {name}
            </Typography>
            <Typography color='text.secondary'>@{user.username}</Typography>
          </div>
        </Stack>
        <Stack component='dl' spacing={1.5} sx={{ m: 0 }}>
          <ProfileField label='Email'>{user.email}</ProfileField>
          <ProfileField label='Role'>
            <Chip label={user.role} size='small' />
          </ProfileField>
          <ProfileField label='Member since'>{formatDate(user.createdAt)}</ProfileField>
          <ProfileField label='User ID'>
            <Typography component='span' sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
              {user.uuid}
            </Typography>
          </ProfileField>
        </Stack>
        <Stack spacing={1} sx={{ mt: 3 }}>
          <Typography id={themeLabelId} variant='body2' color='text.secondary'>
            Theme
          </Typography>
          <ThemeSwitch value={preference} onChange={setPreference} labelledBy={themeLabelId} />
        </Stack>
        <Stack
          direction='row'
          sx={{ mt: 3, justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}
        >
          <Button component={RouterLink} to='/memos' variant='contained'>
            My memos
          </Button>
          <Button color='error' variant='outlined' onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Stack>
      </Paper>
      <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
    </Container>
  );
};

const ProfileField: FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div>
    <Typography component='dt' variant='body2' color='text.secondary'>
      {label}
    </Typography>
    <Typography component='dd' sx={{ m: 0 }}>
      {children}
    </Typography>
  </div>
);

export default ProfilePage;
