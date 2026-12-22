import type { ErrorCode, FieldError } from './types';
import i18n from '../i18n/i18n';

/**
 * An error response from the API, or a request that never got one (`status` 0). `code` is
 * the API's stable name for the error; tell errors apart by it, not by the English message.
 * Responses that don't come from the API itself, such as a proxy's 502, have none.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: ErrorCode;
  /** The invalid fields of a 422 response, keyed like `body.username`. */
  readonly details?: Record<string, FieldError>;

  constructor(
    status: number,
    message: string,
    { code, details }: { code?: ErrorCode; details?: Record<string, FieldError> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

/** Whether `error` is an ApiError with one of the given statuses. */
export const hasStatus = (error: unknown, ...statuses: number[]): error is ApiError =>
  isApiError(error) && statuses.includes(error.status);

/**
 * Whether the API refused a new password as a common one or one found in a data breach: the
 * checks only it can make. Forms show the error on the new password's field.
 */
export const isRefusedPassword = (error: unknown): error is ApiError =>
  isApiError(error) && (error.code === 'PASSWORD_TOO_COMMON' || error.code === 'PASSWORD_BREACHED');

/**
 * The field messages of a 422 response, keyed by top-level field name: `body.username`
 * and `username` both become `username`, and an invalid list item such as
 * `body.tags.$1` becomes `tags`. The first message for a field wins.
 */
export const fieldErrors = (error: unknown): Record<string, string> => {
  if (!isApiError(error) || !error.details) return {};
  const errors: Record<string, string> = {};
  for (const [key, detail] of Object.entries(error.details)) {
    const field = key.replace(/^body\./, '').split(/[.[]/)[0];
    errors[field] ??= detail.message;
  }
  return errors;
};

/**
 * A message to show for any error thrown while talking to the API, in the user's language.
 * The API's own errors are worded from their code; one without a code, or with a code these
 * catalogs don't have yet, is shown as the API worded it. Server errors get one general text,
 * except a mail server that failed, which the user can't mistake for a bug of the app and can
 * try again after.
 */
export const errorMessage = (error: unknown): string => {
  if (isApiError(error)) {
    if (error.status === 0) return i18n.t('errors.network');
    if (error.status === 429) return i18n.t('errors.tooManyAttempts');
    if (error.status >= 500 && error.code !== 'EMAIL_SEND_FAILED') return i18n.t('errors.server');
    if (error.code && i18n.exists(`apiErrors.${error.code}`)) {
      return i18n.t(`apiErrors.${error.code}`);
    }
    return error.message;
  }
  return i18n.t('errors.unknown');
};
