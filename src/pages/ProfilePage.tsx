import { useState, type FC, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import { Avatar, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { formatDate } from '../utils/format';
import DeleteAccountDialog from '../components/DeleteAccountDialog';

/** The signed-in user's account. Only rendered inside RequireAuth, so `user` is set. */
const ProfilePage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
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
          <ProfileField label={t('common.email')}>{user.email}</ProfileField>
          <ProfileField label={t('profile.role')}>
            <Chip label={user.role} size='small' />
          </ProfileField>
          <ProfileField label={t('profile.memberSince')}>{formatDate(user.createdAt)}</ProfileField>
          <ProfileField label={t('profile.userId')}>
            <Typography component='span' sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
              {user.uuid}
            </Typography>
          </ProfileField>
        </Stack>
        <Stack
          direction='row'
          sx={{ mt: 3, justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}
        >
          <Button component={RouterLink} to='/memos' variant='contained'>
            {t('profile.myMemos')}
          </Button>
          <Button color='error' variant='outlined' onClick={() => setDeleting(true)}>
            {t('profile.deleteAccount')}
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
