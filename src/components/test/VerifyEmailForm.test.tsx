import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { RESEND_PAUSE_MS } from '../VerifyEmailForm';
import { server } from '../../test/server';
import {
  errorResponse,
  TEST_PASSWORD,
  VERIFICATION_CODE,
  api,
  mockApi,
  testUser,
} from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { VerifyEmailRequest } from '../../api/types';

/** Logs in to an account whose email address waits for its code, and waits for the code screen. */
const renderCodeScreen = async () => {
  mockApi.emailVerified = false;
  const result = renderWithProviders(<AppRoutes />, { route: '/login' });
  const { user } = result;
  await user.type(await screen.findByLabelText('Username'), testUser.username);
  await user.type(screen.getByLabelText('Password'), TEST_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByRole('heading', { name: 'Confirm your email address' });
  return result;
};

const enterCode = async (
  user: Awaited<ReturnType<typeof renderCodeScreen>>['user'],
  code: string,
) => {
  await user.type(screen.getByLabelText('Code'), code);
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
};

const resendButton = () => screen.getByRole('button', { name: 'Send a new code' });

afterEach(() => {
  vi.useRealTimers();
});

describe('VerifyEmailForm', () => {
  it('marks a wrong code on the field', async () => {
    const { user } = await renderCodeScreen();

    await enterCode(user, '00000000');

    expect(await screen.findByText('The code is incorrect')).toBeInTheDocument();
    expect(screen.getByLabelText('Code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('checks the code is 8 digits before sending it', async () => {
    let sent = 0;
    server.use(
      http.post(api('/auth/verify-email'), () => {
        sent++;
        return HttpResponse.json({});
      }),
    );
    const { user } = await renderCodeScreen();

    await enterCode(user, '1234');

    expect(screen.getByText('Please provide the 8-digit code')).toBeInTheDocument();
    expect(sent).toBe(0);
  });

  it('accepts a code pasted with spaces, and sends it without them', async () => {
    const bodies: VerifyEmailRequest[] = [];
    server.use(
      http.post(api('/auth/verify-email'), async ({ request }) => {
        bodies.push((await request.clone().json()) as VerifyEmailRequest);
      }),
    );
    const { user } = await renderCodeScreen();

    await enterCode(user, '1234 5678');

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Alice Liddell!' }),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      { username: testUser.username, password: TEST_PASSWORD, code: VERIFICATION_CODE },
    ]);
  });

  it('says when the code is no longer valid', async () => {
    server.use(
      http.post(api('/auth/verify-email'), () =>
        errorResponse(
          403,
          'VERIFICATION_CODE_EXPIRED',
          'The code is no longer valid, please request a new one',
        ),
      ),
    );
    const { user } = await renderCodeScreen();

    await enterCode(user, VERIFICATION_CODE);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The code is no longer valid, please request a new one',
    );
  });

  it('sends a new code in the app language, then waits a minute before offering another', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    const { user } = await renderCodeScreen();

    await user.click(resendButton());

    expect(
      await screen.findByText('A new code is on its way. Only the newest code works.'),
    ).toBeInTheDocument();
    expect(mockApi.verificationEmails).toEqual(['en']);
    expect(resendButton()).toBeDisabled();

    await act(() => vi.advanceTimersByTimeAsync(RESEND_PAUSE_MS));
    expect(resendButton()).toBeEnabled();
  });

  it('also waits a minute after the email could not be sent, as the API then sends none', async () => {
    server.use(
      http.post(api('/auth/verify-email/resend'), () =>
        errorResponse(
          503,
          'EMAIL_SEND_FAILED',
          'The email with the code could not be sent, please try again later',
        ),
      ),
    );
    const { user } = await renderCodeScreen();

    await user.click(resendButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email with the code could not be sent, please try again later',
    );
    expect(resendButton()).toBeDisabled();
  });

  it('lets the user ask again at once when the request never reached the API', async () => {
    server.use(http.post(api('/auth/verify-email/resend'), () => HttpResponse.error()));
    const { user } = await renderCodeScreen();

    await user.click(resendButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(resendButton()).toBeEnabled();
  });
});
