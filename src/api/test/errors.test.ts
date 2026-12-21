import { describe, expect, it } from 'vitest';
import i18n from '../../i18n/i18n';
import { ApiError, errorMessage, fieldErrors, hasStatus, isApiError } from '../errors';
import type { ErrorCode } from '../types';

describe('ApiError', () => {
  it('is an Error with a status, and optionally a code and details', () => {
    const error = new ApiError(422, 'Validation failed', {
      code: 'VALIDATION_FAILED',
      details: { 'body.x': { message: 'bad' } },
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiError');
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.message).toBe('Validation failed');
    expect(error.details).toEqual({ 'body.x': { message: 'bad' } });
  });

  it('has neither a code nor details when none are given', () => {
    expect(new ApiError(502, 'Bad Gateway')).toMatchObject({ code: undefined, details: undefined });
  });
});

describe('isApiError and hasStatus', () => {
  it('recognize ApiErrors only', () => {
    expect(isApiError(new ApiError(400, 'x'))).toBe(true);
    expect(isApiError(new Error('x'))).toBe(false);
    expect(isApiError({ status: 400 })).toBe(false);
  });

  it('hasStatus matches any of the given statuses', () => {
    const error = new ApiError(409, 'Conflict');

    expect(hasStatus(error, 409)).toBe(true);
    expect(hasStatus(error, 401, 409)).toBe(true);
    expect(hasStatus(error, 401)).toBe(false);
    expect(hasStatus(new Error('x'), 409)).toBe(false);
  });
});

describe('fieldErrors', () => {
  it('maps 422 details to messages keyed by field name', () => {
    const error = new ApiError(422, 'Validation failed', {
      details: {
        'body.username': { message: 'Too short', value: 'a' },
        search: { message: 'Too long' },
      },
    });

    expect(fieldErrors(error)).toEqual({ username: 'Too short', search: 'Too long' });
  });

  it('reports an invalid list item under its list, keeping the first message', () => {
    const error = new ApiError(422, 'Validation failed', {
      details: {
        'body.tags.$1': { message: 'Bad tag' },
        'body.tags': { message: 'Too many tags' },
      },
    });

    expect(fieldErrors(error)).toEqual({ tags: 'Bad tag' });
  });

  it('is empty for errors without details', () => {
    expect(fieldErrors(new ApiError(401, 'x'))).toEqual({});
    expect(fieldErrors(new Error('x'))).toEqual({});
    expect(fieldErrors(undefined)).toEqual({});
  });
});

describe('errorMessage', () => {
  it.each([
    [
      new ApiError(0, 'Network error'),
      'Cannot reach the server. Check your connection and try again.',
    ],
    [
      new ApiError(429, 'Too many requests'),
      'Too many attempts. Please wait a while and try again.',
    ],
    [new ApiError(500, 'Internal'), 'Something went wrong on the server. Please try again.'],
    [new ApiError(503, 'Unavailable'), 'Something went wrong on the server. Please try again.'],
    // A mail server that failed is named, so the user knows to try again later.
    [
      new ApiError(503, 'Could not send', { code: 'EMAIL_SEND_FAILED' }),
      'The email with the code could not be sent, please try again later',
    ],
    [new ApiError(403, 'Only ADMINs can do that'), 'Only ADMINs can do that'],
    // The API's errors are worded from their code, not from its message.
    [
      new ApiError(403, 'Only the memo’s ADMINs can assign the MOD role', {
        code: 'ROLE_NOT_ASSIGNABLE',
      }),
      "Only the memo's ADMINs can assign the MOD and ADMIN roles",
    ],
    // A code these catalogs don't have yet: the API's own wording.
    [new ApiError(403, 'Something new', { code: 'SOMETHING_NEW' as ErrorCode }), 'Something new'],
    [new Error('boom'), 'Something went wrong. Please try again.'],
  ])('describes %o', (error, message) => {
    expect(errorMessage(error)).toBe(message);
  });
});

describe('errorMessage in Polish', () => {
  it('words the API’s errors, and its own, in Polish', async () => {
    await i18n.changeLanguage('pl');

    expect(
      errorMessage(new ApiError(403, 'Incorrect password', { code: 'INCORRECT_PASSWORD' })),
    ).toBe('Nieprawidłowe hasło');
    expect(errorMessage(new ApiError(0, 'Network error'))).toBe(
      'Nie można połączyć się z serwerem. Sprawdź połączenie i spróbuj ponownie.',
    );
    // Without a code there is nothing to translate: the API's own words.
    expect(errorMessage(new ApiError(400, 'Unexpected token'))).toBe('Unexpected token');
  });
});
