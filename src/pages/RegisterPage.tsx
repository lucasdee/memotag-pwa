import { useState, type FC, type FormEvent } from 'react';
import { Link as RouterLink, useLocation } from 'react-router';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import CenteredCard from '../components/CenteredCard';
import VerifyEmailForm from '../components/VerifyEmailForm';
import { useAuth } from '../auth/useAuth';
import { errorMessage, fieldErrors, hasStatus, isApiError, isRefusedPassword } from '../api/errors';
import type { LoginRequest } from '../api/types';
import {
  hasErrors,
  newPasswordInput,
  validateRegister,
  type FieldErrors,
  type RegisterValues,
} from '../utils/validation';
import { useRegistrationEnabled, useRegistrationRefused } from '../hooks/useSystemSettings';

const EMPTY: RegisterValues = {
  username: '',
  email: '',
  displayName: '',
  password: '',
  confirmPassword: '',
};

/**
 * Maps an error from the API to field messages. The API checks the username before
 * saving, so any other 409 means the email address is already registered.
 */
const errorsFrom = (error: unknown, t: TFunction): FieldErrors => {
  if (hasStatus(error, 409)) {
    return error.code === 'USERNAME_TAKEN'
      ? { username: t('register.usernameTaken') }
      : { email: t('register.emailTaken') };
  }
  if (isRefusedPassword(error)) return { password: errorMessage(error) };
  return fieldErrors(error);
};

/**
 * Creates the account and signs in; PublicOnly then takes the user where they were going, or to
 * their profile. While an admin requires email addresses to be confirmed, it asks for the emailed
 * code first. While an admin has turned registration off, the form is greyed out.
 */
const RegisterPage: FC = () => {
  const { register } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const registrationEnabled = useRegistrationEnabled();
  const registrationRefused = useRegistrationRefused();
  const [values, setValues] = useState<RegisterValues>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set once the account exists but its email address waits for the code.
  const [pending, setPending] = useState<LoginRequest>();

  const change = (field: keyof RegisterValues) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateRegister(values);
    setErrors(invalid);
    setFormError(null);
    if (hasErrors(invalid)) return;

    setSubmitting(true);
    try {
      await register({
        username: values.username,
        email: values.email,
        password: values.password,
        displayName: values.displayName.trim() || undefined,
      });
    } catch (error) {
      setSubmitting(false);
      // The account was created; signing in with it waits for the code.
      if (isApiError(error) && error.code === 'EMAIL_NOT_VERIFIED') {
        setPending({ username: values.username, password: values.password });
        return;
      }
      // Registration was turned off after the settings were loaded. Greying out the form says
      // so; what the user typed stays.
      if (isApiError(error) && error.code === 'REGISTRATION_CLOSED') {
        registrationRefused();
        return;
      }
      const invalidFields = errorsFrom(error, t);
      setErrors(invalidFields);
      if (!hasErrors(invalidFields)) setFormError(errorMessage(error));
    }
  };

  const field = (name: keyof RegisterValues) => ({
    value: values[name],
    onChange: change(name),
    error: !!errors[name],
    helperText: errors[name],
    disabled: !registrationEnabled,
  });

  if (pending) {
    return (
      <VerifyEmailForm
        credentials={pending}
        email={values.email}
        justSent
        onCancel={() => {
          setPending(undefined);
          setValues(EMPTY);
        }}
      />
    );
  }

  return (
    <CenteredCard title={t('register.title')}>
      <Stack component='form' spacing={2} noValidate onSubmit={submit}>
        {!registrationEnabled && <Alert severity='info'>{t('register.closed')}</Alert>}
        {registrationEnabled && formError && <Alert severity='error'>{formError}</Alert>}
        <TextField
          label={t('common.username')}
          autoComplete='username'
          autoFocus
          {...field('username')}
        />
        <TextField
          label={t('common.email')}
          type='email'
          autoComplete='email'
          {...field('email')}
        />
        <TextField
          label={t('register.displayName')}
          autoComplete='name'
          {...field('displayName')}
        />
        <TextField
          label={t('common.password')}
          type='password'
          autoComplete='new-password'
          slotProps={{ htmlInput: newPasswordInput }}
          {...field('password')}
          helperText={errors.password ?? t('common.passwordRules')}
        />
        <TextField
          label={t('register.confirmPassword')}
          type='password'
          autoComplete='new-password'
          slotProps={{ htmlInput: newPasswordInput }}
          {...field('confirmPassword')}
        />
        <Button
          type='submit'
          variant='contained'
          size='large'
          loading={submitting}
          disabled={!registrationEnabled}
        >
          {t('register.submit')}
        </Button>
        <Typography variant='body2'>
          {t('register.alreadyRegistered')}{' '}
          {/* The state says where PublicOnly takes the user after logging in. Replaced, as Back to
              this page would take them there again. */}
          <Link component={RouterLink} to='/login' state={location.state} replace>
            {t('common.logIn')}
          </Link>
        </Typography>
      </Stack>
    </CenteredCard>
  );
};

export default RegisterPage;
