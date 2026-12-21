import { useEffect, useState, type FC, type FormEvent } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import CenteredCard from './CenteredCard';
import { useAuth } from '../auth/useAuth';
import { errorMessage, hasStatus, isApiError } from '../api/errors';
import type { LoginRequest } from '../api/types';
import { validateVerificationCode, verificationCode } from '../utils/validation';

/** How long the API waits after a code before it sends another (see the resend endpoint). */
export const RESEND_PAUSE_MS = 60_000;

type Props = {
  /** What the user just typed into the register or login form: the code screen signs in with it. */
  credentials: LoginRequest;
  /** The address the code went to, when it is known (right after registering). */
  email?: string;
  /** Whether a code was just sent (after registering): the API sends no other for a minute. */
  justSent?: boolean;
  /** Goes back to the form the credentials came from. */
  onCancel: () => void;
};

/**
 * Asks for the code emailed to a new account, and signs in with it; PublicOnly then takes the user
 * where they were going, or to their profile. The credentials stay in memory only: a reload ends
 * here, and logging in again comes back to this screen.
 */
const VerifyEmailForm: FC<Props> = ({ credentials, email, justSent = false, onCancel }) => {
  const { verifyEmail, resendVerificationCode } = useAuth();
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendPaused, setResendPaused] = useState(justSent);

  useEffect(() => {
    if (!resendPaused) return;
    const timer = setTimeout(() => setResendPaused(false), RESEND_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [resendPaused]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateVerificationCode(code);
    setCodeError(invalid);
    setFormError(null);
    if (invalid) return;

    setSubmitting(true);
    try {
      await verifyEmail(credentials, verificationCode(code));
    } catch (error) {
      setSubmitting(false);
      if (isApiError(error) && error.code === 'VERIFICATION_CODE_INVALID') {
        setCodeError(errorMessage(error));
      } else {
        setFormError(errorMessage(error));
      }
    }
  };

  const resend = async () => {
    setFormError(null);
    setResent(false);
    setResending(true);
    try {
      await resendVerificationCode(credentials);
      setResent(true);
      setResendPaused(true);
    } catch (error) {
      setFormError(errorMessage(error));
      // The API stored the new code before the mail server failed, so it sends none for a
      // minute: asking again sooner would look like it worked.
      if (hasStatus(error, 503)) setResendPaused(true);
    } finally {
      setResending(false);
    }
  };

  return (
    <CenteredCard title={t('verifyEmail.title')}>
      <Stack component='form' spacing={2} noValidate onSubmit={submit}>
        {formError && <Alert severity='error'>{formError}</Alert>}
        {!formError && resent && <Alert severity='success'>{t('verifyEmail.resent')}</Alert>}
        <Typography variant='body2'>
          {email ? t('verifyEmail.sentTo', { email }) : t('verifyEmail.sent')}
        </Typography>
        <TextField
          label={t('verifyEmail.code')}
          autoComplete='one-time-code'
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          error={!!codeError}
          helperText={codeError}
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        />
        <Button type='submit' variant='contained' size='large' loading={submitting}>
          {t('verifyEmail.submit')}
        </Button>
        <Stack direction='row' spacing={1} sx={{ justifyContent: 'space-between' }}>
          <Button onClick={onCancel}>{t('verifyEmail.back')}</Button>
          <Button onClick={resend} loading={resending} disabled={resendPaused}>
            {t('verifyEmail.resend')}
          </Button>
        </Stack>
      </Stack>
    </CenteredCard>
  );
};

export default VerifyEmailForm;
