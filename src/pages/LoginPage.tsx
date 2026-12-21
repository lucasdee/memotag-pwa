import { useState, type FC, type FormEvent } from 'react';
import { Link as RouterLink, useLocation } from 'react-router';
import { Alert, Box, Button, Link, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import CenteredCard from '../components/CenteredCard';
import VerifyEmailForm from '../components/VerifyEmailForm';
import { useAuth } from '../auth/useAuth';
import { errorMessage, fieldErrors, hasStatus, isApiError } from '../api/errors';
import { hasErrors, validateLogin, type FieldErrors, type LoginValues } from '../utils/validation';
import { useRegistrationEnabled } from '../hooks/useSystemSettings';

/**
 * On success, PublicOnly takes the user where they were going, or to their profile. An account
 * whose email address isn't confirmed yet is asked for the emailed code first.
 */
const LoginPage: FC = () => {
  const { login, signedOutBy } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const registrationEnabled = useRegistrationEnabled();
  const [values, setValues] = useState<LoginValues>({ username: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const change = (field: keyof LoginValues) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateLogin(values);
    setErrors(invalid);
    setFormError(null);
    if (hasErrors(invalid)) return;

    setSubmitting(true);
    try {
      await login(values);
    } catch (error) {
      if (isApiError(error) && error.code === 'EMAIL_NOT_VERIFIED') {
        setSubmitting(false);
        setVerifying(true);
        return;
      }
      setErrors(fieldErrors(error));
      setFormError(hasStatus(error, 401) ? t('login.invalidCredentials') : errorMessage(error));
      setSubmitting(false);
    }
  };

  if (verifying) {
    return <VerifyEmailForm credentials={values} onCancel={() => setVerifying(false)} />;
  }

  return (
    <CenteredCard title={t('login.title')}>
      <Stack component='form' spacing={2} noValidate onSubmit={submit}>
        {formError && <Alert severity='error'>{formError}</Alert>}
        {!formError && signedOutBy === 'expired' && (
          <Alert severity='info'>{t('login.sessionExpired')}</Alert>
        )}
        <TextField
          label={t('common.username')}
          autoComplete='username'
          autoFocus
          value={values.username}
          onChange={change('username')}
          error={!!errors.username}
          helperText={errors.username}
        />
        <TextField
          label={t('common.password')}
          type='password'
          autoComplete='current-password'
          value={values.password}
          onChange={change('password')}
          error={!!errors.password}
          helperText={errors.password}
        />
        <Button type='submit' variant='contained' size='large' loading={submitting}>
          {t('common.logIn')}
        </Button>
        <Typography variant='body2'>
          {t('login.noAccount')}{' '}
          {registrationEnabled ? (
            // The state says where PublicOnly takes the user after registering. Replaced, as Back
            // to this page would take them there again.
            <Link component={RouterLink} to='/register' state={location.state} replace>
              {t('common.register')}
            </Link>
          ) : (
            // A disabled link: greyed out, with no address to follow.
            <>
              <Box
                component='span'
                role='link'
                aria-disabled='true'
                sx={{ color: 'text.disabled' }}
              >
                {t('common.register')}
              </Box>{' '}
              {t('login.registrationOff')}
            </>
          )}
        </Typography>
      </Stack>
    </CenteredCard>
  );
};

export default LoginPage;
