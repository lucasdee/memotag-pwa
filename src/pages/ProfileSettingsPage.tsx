import { useState, type FC, type FormEvent, type ReactNode } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { errorMessage, fieldErrors } from '../api/errors';
import ChangePasswordDialog from '../components/ChangePasswordDialog';
import CurrencyPicker from '../components/CurrencyPicker';
import DeleteAccountDialog from '../components/DeleteAccountDialog';
import { useNotice } from '../hooks/useNotice';
import { formatDate } from '../utils/format';
import { validateDisplayName } from '../utils/validation';
import type { User } from '../api/types';

/**
 * The Settings page's Profile tab: the signed-in user's account, their display name and the
 * default currency of their new shopping lists, which they change here, Change password, and
 * Delete account. Only rendered inside RequireAuth, so `user` is set.
 */
const ProfileSettingsPage: FC = () => {
  const { user } = useAuth();
  return user && <Profile user={user} />;
};

const Profile: FC<{ user: User }> = ({ user }) => {
  const { updateProfile } = useAuth();
  const { t } = useTranslation();
  const { showNotice, snackbar } = useNotice();
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [nameState, setNameState] = useState<{ error?: string; saved?: boolean }>({});
  const [savingName, setSavingName] = useState(false);
  // The currency picked shows while it is saved, then the user's own.
  const [pickedCurrency, setPickedCurrency] = useState<string>();
  const [currencyError, setCurrencyError] = useState<string>();

  const name = user.displayName || user.username;

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateDisplayName(displayName);
    if (invalid) {
      setNameState({ error: invalid });
      return;
    }
    setSavingName(true);
    try {
      // The API stores it trimmed; empty removes it.
      await updateProfile({ displayName });
      setNameState({ saved: true });
    } catch (error) {
      setNameState({ error: fieldErrors(error).displayName ?? errorMessage(error) });
    } finally {
      setSavingName(false);
    }
  };

  const saveCurrency = async (currency: string) => {
    setPickedCurrency(currency);
    setCurrencyError(undefined);
    try {
      await updateProfile({ currency });
    } catch (error) {
      setCurrencyError(t('profile.saveFailed', { error: errorMessage(error) }));
    } finally {
      setPickedCurrency(undefined);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction='row' spacing={2} sx={{ alignItems: 'center' }}>
        <Avatar sx={{ width: 56, height: 56 }}>{name[0].toUpperCase()}</Avatar>
        <div>
          <Typography variant='h6' component='h2'>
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
      <Divider />
      <Box
        component='form'
        onSubmit={saveName}
        noValidate
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}
      >
        <TextField
          label={t('register.displayName')}
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value);
            setNameState({});
          }}
          error={nameState.error !== undefined}
          helperText={nameState.error ?? (nameState.saved ? t('profile.saved') : undefined)}
          sx={{ flex: 1 }}
        />
        <Button type='submit' variant='outlined' loading={savingName} sx={{ mt: 1 }}>
          {t('profile.save')}
        </Button>
      </Box>
      {currencyError && <Alert severity='error'>{currencyError}</Alert>}
      <CurrencyPicker
        value={pickedCurrency ?? user.currency}
        onChange={(currency) => void saveCurrency(currency)}
        disabled={pickedCurrency !== undefined}
        helperText={t('profile.defaultCurrencyHelp')}
      />
      <Divider />
      <div>
        <Button variant='outlined' onClick={() => setChangingPassword(true)}>
          {t('profile.changePassword')}
        </Button>
      </div>
      <ChangePasswordDialog
        open={changingPassword}
        user={user}
        onClose={() => setChangingPassword(false)}
        onChanged={(signedOutOthers) => {
          setChangingPassword(false);
          showNotice(
            signedOutOthers ? t('changePassword.changedSignedOut') : t('changePassword.changed'),
          );
        }}
      />
      <Divider />
      <div>
        <Button color='error' variant='outlined' onClick={() => setDeleting(true)}>
          {t('profile.deleteAccount')}
        </Button>
      </div>
      <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
      {snackbar}
    </Stack>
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

export default ProfileSettingsPage;
