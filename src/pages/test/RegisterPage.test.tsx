import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { errorResponse, api, mockApi, VERIFICATION_CODE } from '../../test/handlers';
import i18n from '../../i18n/i18n';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import type { RegisterRequest } from '../../api/types';

type Values = Partial<
  Record<'username' | 'email' | 'displayName' | 'password' | 'confirm', string>
>;

const VALID: Values = {
  username: 'newbie',
  email: 'newbie@example.com',
  password: 'Correct-Horse-7',
  confirm: 'Correct-Horse-7',
};

const labels = {
  username: 'Username',
  email: 'Email',
  displayName: 'Display name (optional)',
  password: 'Password',
  confirm: 'Confirm password',
} as const;

const renderRegister = async () => {
  const result = renderWithProviders(<AppRoutes />, { route: '/register' });
  await screen.findByRole('heading', { name: 'Register' });
  return result;
};

/** Opens a page that needs a signed-in user, and registers from the login page that comes instead. */
const renderRegisterFrom = async (route: string) => {
  const result = renderWithProviders(<AppRoutes />, { route });
  await result.user.click(await screen.findByRole('link', { name: 'Register' }));
  await screen.findByRole('heading', { name: 'Register' });
  return result;
};

const fillAndSubmit = async (
  user: Awaited<ReturnType<typeof renderRegister>>['user'],
  values: Values,
) => {
  for (const [field, value] of Object.entries(values)) {
    if (value) await user.type(screen.getByLabelText(labels[field as keyof Values]), value);
  }
  await user.click(screen.getByRole('button', { name: 'Create account' }));
};

/** Records the bodies posted to /auth/register, answering with `respond` if given. */
const captureRegister = (respond?: () => Response) => {
  const bodies: RegisterRequest[] = [];
  server.use(
    http.post(api('/auth/register'), async ({ request }) => {
      bodies.push((await request.clone().json()) as RegisterRequest);
      return respond ? respond() : undefined;
    }),
  );
  return bodies;
};

describe('RegisterPage', () => {
  it('checks every field before sending anything', async () => {
    const bodies = captureRegister();
    const { user } = await renderRegister();

    await fillAndSubmit(user, { username: 'ab', email: 'nope', password: '123', confirm: '1234' });

    expect(screen.getByText(/username that is at least 3/)).toBeInTheDocument();
    expect(screen.getByText('Please provide a valid email address')).toBeInTheDocument();
    expect(screen.getByText(/password that is at least 12/)).toBeInTheDocument();
    expect(screen.getByText('The passwords do not match')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('creates the account, signs in and shows the Welcome page', async () => {
    const bodies = captureRegister();
    const { user } = await renderRegister();

    await fillAndSubmit(user, { ...VALID, displayName: '  New Bie  ' });

    expect(await screen.findByRole('heading', { name: 'Welcome, New Bie!' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/home');
    expect(bodies).toEqual([
      {
        username: 'newbie',
        email: 'newbie@example.com',
        password: 'Correct-Horse-7',
        displayName: 'New Bie',
        // The email with a code, when one is required, is in the app's language.
        language: 'en',
      },
    ]);
  });

  it('shows the page the visitor first asked for', async () => {
    const { user } = await renderRegisterFrom('/memos');

    await fillAndSubmit(user, VALID);

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/memos');
  });

  it('sends the email as typed and shows it as the API stored it, lowercased', async () => {
    const bodies = captureRegister();
    const { user } = await renderRegisterFrom('/settings/profile');

    await fillAndSubmit(user, { ...VALID, email: 'NewBie@Example.COM' });

    expect(await screen.findByText('newbie@example.com')).toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ email: 'NewBie@Example.COM' });
  });

  it('leaves out an empty display name', async () => {
    const bodies = captureRegister();
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByRole('heading', { name: 'Welcome, newbie!' })).toBeInTheDocument();
    expect(bodies[0]).not.toHaveProperty('displayName');
  });

  it('marks a taken username', async () => {
    captureRegister(() => errorResponse(409, 'USERNAME_TAKEN', 'Username is already taken'));
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByText('This username is already taken')).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true');
  });

  it('marks an email address that is already registered', async () => {
    captureRegister(() =>
      errorResponse(409, 'DUPLICATE_VALUE', 'A resource with the same unique value already exists'),
    );
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(
      await screen.findByText('An account with this email address already exists'),
    ).toBeInTheDocument();
  });

  it('tells the fields apart by the code, not by the wording', async () => {
    captureRegister(() => errorResponse(409, 'DUPLICATE_VALUE', 'Not this username, but email'));
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(
      await screen.findByText('An account with this email address already exists'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('shows field errors from the API', async () => {
    captureRegister(() =>
      errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
        'body.email': { message: 'Please provide a valid email address' },
      }),
    );
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByText('Please provide a valid email address')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the password rules under the field until it has an error', async () => {
    const { user } = await renderRegister();
    const rules = /At least 12 characters, with a lowercase and an uppercase letter/;

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(rules);

    await fillAndSubmit(user, { ...VALID, password: 'Hi-newbie-2024', confirm: 'Hi-newbie-2024' });

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      "Please provide a password that doesn't contain your username or the first part of your email address",
    );
  });

  it('shows a password the API finds too common on its field', async () => {
    const { user } = await renderRegister();

    // Every rule the app checks passes; only the API knows the word.
    await fillAndSubmit(user, { ...VALID, password: 'Password123!', confirm: 'Password123!' });

    const message = 'This password is too common, please choose another one';
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(message);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows other errors above the form', async () => {
    captureRegister(() => HttpResponse.json({ message: 'Slow down' }, { status: 429 }));
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });

  it('links to the login page', async () => {
    const { user } = await renderRegister();

    await user.click(screen.getByRole('link', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('greys out the form while registration is turned off', async () => {
    mockApi.settings = { ...mockApi.settings, registrationEnabled: false };
    await renderRegister();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Registration is turned off, so no new accounts can be created.',
    );
    for (const label of Object.values(labels)) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeVisible();
  });

  it('greys out the form, keeping what was typed, when registration was turned off meanwhile', async () => {
    // An admin turns registration off once the page has loaded its settings: just before the
    // registration arrives, which the fake API then refuses. Turning it off any earlier could
    // reach the page's own settings request, if that is still on its way, and grey out the form
    // before it is sent.
    server.use(
      http.post(
        api('/auth/register'),
        () => {
          mockApi.settings = { ...mockApi.settings, registrationEnabled: false };
        },
        { once: true },
      ),
    );
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByRole('alert')).toHaveTextContent('Registration is turned off');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    expect(screen.getByLabelText('Username')).toHaveValue('newbie');
    expect(screen.getByLabelText('Username')).toBeDisabled();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(currentLocation()).toHaveTextContent('/register');
  });

  it('opens the form again when registration reopened since it was refused', async () => {
    // The API refuses once, but the settings it then returns say registration is open.
    server.use(
      http.post(
        api('/auth/register'),
        () => errorResponse(403, 'REGISTRATION_CLOSED', 'Registration is turned off'),
        { once: true },
      ),
    );
    const { user } = await renderRegister();

    await fillAndSubmit(user, VALID);

    expect(await screen.findByRole('button', { name: 'Create account' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('while email addresses must be confirmed', () => {
    const requireConfirmation = () => {
      mockApi.settings = { ...mockApi.settings, emailVerificationRequired: true };
    };

    it('asks for the emailed code, then signs in with it', async () => {
      requireConfirmation();
      const { user } = await renderRegister();

      await fillAndSubmit(user, { ...VALID, email: 'NewBie@Example.com' });

      expect(
        await screen.findByRole('heading', { name: 'Confirm your email address' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'We sent an 8-digit code to NewBie@Example.com. Enter it to finish creating your account.',
        ),
      ).toBeInTheDocument();
      expect(mockApi.verificationEmails).toEqual(['en']);
      // The code was just sent: the API sends no other for a minute.
      expect(screen.getByRole('button', { name: 'Send a new code' })).toBeDisabled();

      await user.type(screen.getByLabelText('Code'), VERIFICATION_CODE);
      await user.click(screen.getByRole('button', { name: 'Confirm' }));

      expect(await screen.findByRole('heading', { name: 'Welcome, newbie!' })).toBeInTheDocument();
      expect(currentLocation()).toHaveTextContent('/home');
    });

    it('shows the page the visitor first asked for once the code is confirmed', async () => {
      requireConfirmation();
      const { user } = await renderRegisterFrom('/memos');
      await fillAndSubmit(user, VALID);

      await user.type(await screen.findByLabelText('Code'), VERIFICATION_CODE);
      await user.click(screen.getByRole('button', { name: 'Confirm' }));

      expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
      expect(currentLocation()).toHaveTextContent('/memos');
    });

    it('goes back to an empty form', async () => {
      requireConfirmation();
      const { user } = await renderRegister();
      await fillAndSubmit(user, VALID);

      await user.click(await screen.findByRole('button', { name: 'Back' }));

      expect(screen.getByRole('heading', { name: 'Register' })).toBeInTheDocument();
      expect(screen.getByLabelText('Username')).toHaveValue('');
    });

    it('emails the code in the language the app is in', async () => {
      requireConfirmation();
      const { user } = await renderRegister();
      for (const [field, value] of Object.entries(VALID)) {
        await user.type(screen.getByLabelText(labels[field as keyof Values]), value!);
      }

      await act(() => i18n.changeLanguage('pl'));
      await user.click(screen.getByRole('button', { name: 'Utwórz konto' }));

      expect(
        await screen.findByRole('heading', { name: 'Potwierdź adres e-mail' }),
      ).toBeInTheDocument();
      expect(mockApi.verificationEmails).toEqual(['pl']);
    });

    it('says so when the email with the code could not be sent', async () => {
      requireConfirmation();
      captureRegister(() =>
        errorResponse(
          503,
          'EMAIL_SEND_FAILED',
          'The email with the code could not be sent, please try again later',
        ),
      );
      const { user } = await renderRegister();

      await fillAndSubmit(user, VALID);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The email with the code could not be sent, please try again later',
      );
      expect(screen.getByLabelText('Username')).toHaveValue('newbie');
    });
  });
});
