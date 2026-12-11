import { useState, type FC, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/errors';
import ConfirmDialog from './ConfirmDialog';

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Asks for the password before deleting the signed-in user's account. Once it is
 * deleted, the AuthProvider signs out, and RequireAuth leaves for the home screen.
 */
const DeleteAccountDialog: FC<Props> = ({ open, onClose }) => (
  <ConfirmDialog open={open} onClose={onClose}>
    {/* Mounted only while open, so the password is forgotten when the dialog closes. */}
    {open && <DeleteAccountConfirm onClose={onClose} />}
  </ConfirmDialog>
);

const DeleteAccountConfirm: FC<Pick<Props, 'onClose'>> = ({ onClose }) => {
  const { deleteAccount } = useAuth();
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: deleteAccount });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) mutation.mutate(password);
  };

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>{t('deleteAccount.title')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {mutation.isError && <Alert severity='error'>{errorMessage(mutation.error)}</Alert>}
          <DialogContentText component='div'>
            <span>{t('deleteAccount.intro')}</span>
            <ul>
              <li>{t('deleteAccount.ownMemos')}</li>
              <li>{t('deleteAccount.shares')}</li>
              <li>{t('deleteAccount.access')}</li>
            </ul>
            <span>{t('deleteAccount.irreversible')}</span>
          </DialogContentText>
          <TextField
            label={t('common.password')}
            type='password'
            autoComplete='current-password'
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            helperText={t('deleteAccount.passwordHelp')}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          type='submit'
          color='error'
          variant='contained'
          disabled={!password}
          loading={mutation.isPending}
        >
          {t('profile.deleteAccount')}
        </Button>
      </DialogActions>
    </form>
  );
};

export default DeleteAccountDialog;
