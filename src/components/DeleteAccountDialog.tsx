import { useState, type FC, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/errors';

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Asks for the password before deleting the signed-in user's account. Once it is
 * deleted, the AuthProvider signs out, and RequireAuth leaves for the home screen.
 */
const DeleteAccountDialog: FC<Props> = ({ open, onClose }) => (
  <Dialog open={open} onClose={onClose} fullWidth maxWidth='xs'>
    {/* Mounted only while open, so the password is forgotten when the dialog closes. */}
    {open && <DeleteAccountConfirm onClose={onClose} />}
  </Dialog>
);

const DeleteAccountConfirm: FC<Pick<Props, 'onClose'>> = ({ onClose }) => {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: deleteAccount });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) mutation.mutate(password);
  };

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>Delete your account?</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {mutation.isError && <Alert severity='error'>{errorMessage(mutation.error)}</Alert>}
          <DialogContentText component='div'>
            This deletes, for good:
            <ul>
              <li>the memos you wrote, for everyone they are shared with,</li>
              <li>the shares you made of other users’ memos,</li>
              <li>your access to the memos others shared with you.</li>
            </ul>
            This can’t be undone.
          </DialogContentText>
          <TextField
            label='Password'
            type='password'
            autoComplete='current-password'
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            helperText='Enter your password to confirm.'
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          type='submit'
          color='error'
          variant='contained'
          disabled={!password}
          loading={mutation.isPending}
        >
          Delete account
        </Button>
      </DialogActions>
    </form>
  );
};

export default DeleteAccountDialog;
