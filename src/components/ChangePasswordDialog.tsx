import { useId, useState, type FC, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  Stack,
  TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { errorMessage, fieldErrors, isApiError, isRefusedPassword } from '../api/errors';
import type { User } from '../api/types';
import {
  hasErrors,
  newPasswordInput,
  validateChangePassword,
  type ChangePasswordValues,
  type FieldErrors,
} from '../utils/validation';
import ConfirmDialog from './ConfirmDialog';

type Props = {
  open: boolean;
  user: User;
  onClose: () => void;
  /** After the password changed, with whether the other devices were signed out. */
  onChanged: (signedOutOthers: boolean) => void;
};

const EMPTY: ChangePasswordValues = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** The API's refusals that belong to a field, on that field. */
const errorsFrom = (error: unknown): FieldErrors => {
  if (isApiError(error) && error.code === 'INCORRECT_PASSWORD') {
    return { currentPassword: errorMessage(error) };
  }
  if (isRefusedPassword(error)) return { newPassword: errorMessage(error) };
  return fieldErrors(error);
};

/**
 * Asks for the current password and the new one twice, and whether to sign out the other
 * devices (on by default: a password is usually changed because someone else may know it). This
 * device stays signed in either way.
 */
const ChangePasswordDialog: FC<Props> = ({ open, onClose, ...props }) => (
  <ConfirmDialog open={open} onClose={onClose}>
    {/* Mounted only while open, so the passwords are forgotten when the dialog closes. */}
    {open && <ChangePasswordForm onClose={onClose} {...props} />}
  </ConfirmDialog>
);

const ChangePasswordForm: FC<Omit<Props, 'open'>> = ({ user, onClose, onChanged }) => {
  const { changePassword } = useAuth();
  const { t } = useTranslation();
  const [values, setValues] = useState(EMPTY);
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const mutation = useMutation({
    mutationFn: changePassword,
    // Here rather than in `mutate`, whose callbacks don't run once the form is unmounted: closed
    // while the change was on its way, it must still say the password changed.
    onSuccess: (_data, { signOutOtherDevices }) => onChanged(signOutOtherDevices ?? true),
  });
  const signOutHelpId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateChangePassword(values, user);
    setErrors(invalid);
    if (hasErrors(invalid)) return;
    mutation.mutate(
      {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        signOutOtherDevices: signOutOthers,
      },
      // Field errors only matter while the form is open.
      { onError: (error) => setErrors(errorsFrom(error)) },
    );
  };

  const field = (name: keyof ChangePasswordValues) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    error: !!errors[name],
    helperText: errors[name],
  });

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>{t('changePassword.title')}</DialogTitle>
      <DialogContent>
        {/* Tells password managers which saved login the new password belongs to. */}
        <input
          type='text'
          name='username'
          autoComplete='username'
          value={user.username}
          readOnly
          hidden
        />
        <Stack spacing={2}>
          {mutation.isError && !hasErrors(errors) && (
            <Alert severity='error'>{errorMessage(mutation.error)}</Alert>
          )}
          <TextField
            label={t('changePassword.current')}
            type='password'
            autoComplete='current-password'
            autoFocus
            {...field('currentPassword')}
          />
          <TextField
            label={t('changePassword.new')}
            type='password'
            autoComplete='new-password'
            slotProps={{ htmlInput: newPasswordInput }}
            {...field('newPassword')}
            helperText={errors.newPassword ?? t('common.passwordRules')}
          />
          <TextField
            label={t('changePassword.confirm')}
            type='password'
            autoComplete='new-password'
            slotProps={{ htmlInput: newPasswordInput }}
            {...field('confirmPassword')}
          />
          <div>
            <FormControlLabel
              control={
                <Checkbox
                  checked={signOutOthers}
                  onChange={(event) => setSignOutOthers(event.target.checked)}
                  slotProps={{ input: { 'aria-describedby': signOutHelpId } }}
                />
              }
              label={t('changePassword.signOutOthers')}
            />
            <FormHelperText id={signOutHelpId} sx={{ mt: 0 }}>
              {t('changePassword.signOutOthersHelp')}
            </FormHelperText>
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button type='submit' variant='contained' loading={mutation.isPending}>
          {t('profile.changePassword')}
        </Button>
      </DialogActions>
    </form>
  );
};

export default ChangePasswordDialog;
