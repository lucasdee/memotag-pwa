import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import {
  errorResponse,
  TEST_PASSWORD,
  VERIFICATION_CODE,
  api,
  mockApi,
  testUser,
} from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';

/** Renders the app's routes at /login and waits for the form. */
const renderLogin = async () => {
  const result = renderWithProviders(<AppRoutes />, { route: '/login' });
  await screen.findByRole('heading', { name: 'Log in' });
  return result;
};

const fillAndSubmit = async (
  user: Awaited<ReturnType<typeof renderLogin>>['user'],
  username: string,
  password: string,
) => {
  if (username) await user.type(screen.getByLabelText('Username'), username);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
};

describe('LoginPage', () => {
  it('requires both fields before sending anything', async () => {
    let requests = 0;
    server.use(
      http.post(api('/auth/login'), () => {
        requests++;
        return HttpResponse.json({});
      }),
    );
    const { user } = await renderLogin();

    await fillAndSubmit(user, '', '');

    expect(screen.getByText('Please enter your username')).toBeInTheDocument();
    expect(screen.getByText('Please enter your password')).toBeInTheDocument();
    expect(requests).toBe(0);
  });

  it('logs in and shows the Welcome page', async () => {
    const { user } = await renderLogin();

    await fillAndSubmit(user, testUser.username, TEST_PASSWORD);

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Alice Liddell!' }),
    ).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/home');
  });

  it('says so when the credentials are wrong, and lets the user try again', async () => {
    const { user } = await renderLogin();

    await fillAndSubmit(user, testUser.username, 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password.');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
    expect(currentLocation()).toHaveTextContent('/login');
  });

  it.each([
    [429, 'Too many attempts. Please wait a while and try again.'],
    [500, 'Something went wrong on the server. Please try again.'],
  ])('explains a %i response', async (status, message) => {
    server.use(
      http.post(api('/auth/login'), () => HttpResponse.json({ message: 'x' }, { status })),
    );
    const { user } = await renderLogin();

    await fillAndSubmit(user, 'alice', 'whatever');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('shows field errors from the API', async () => {
    server.use(
      http.post(api('/auth/login'), () =>
        errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
          'body.username': { message: 'Please provide a valid username' },
        }),
      ),
    );
    const { user } = await renderLogin();

    await fillAndSubmit(user, 'alice', 'whatever');

    expect(await screen.findByText('Please provide a valid username')).toBeInTheDocument();
  });

  it('links to the register page', async () => {
    const { user } = await renderLogin();

    await user.click(screen.getByRole('link', { name: 'Register' }));

    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument();
  });

  it('shows the page the visitor first asked for, also after a look at the register page', async () => {
    const { user } = renderWithProviders(<AppRoutes />, { route: '/memos' });
    await user.click(await screen.findByRole('link', { name: 'Register' }));
    await user.click(await screen.findByRole('link', { name: 'Log in' }));
    await screen.findByRole('heading', { name: 'Log in' });

    await fillAndSubmit(user, testUser.username, TEST_PASSWORD);

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/memos');
  });

  it('greys out the Register link while registration is turned off', async () => {
    mockApi.settings = { ...mockApi.settings, registrationEnabled: false };
    await renderLogin();

    expect(await screen.findByText(/registration is turned off/)).toBeVisible();
    const register = screen.getByRole('link', { name: 'Register' });
    expect(register).toHaveAttribute('aria-disabled', 'true');
    expect(register).not.toHaveAttribute('href');
  });

  it('asks an account whose email address is not confirmed for the code, then signs in', async () => {
    mockApi.emailVerified = false;
    const { user } = await renderLogin();

    await fillAndSubmit(user, testUser.username, TEST_PASSWORD);

    expect(
      await screen.findByText(
        "Enter the 8-digit code sent to your email address. You can log in once it's confirmed.",
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Code'), VERIFICATION_CODE);
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Alice Liddell!' }),
    ).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/home');
  });

  it('goes back from the code to the login form', async () => {
    mockApi.emailVerified = false;
    const { user } = await renderLogin();
    await fillAndSubmit(user, testUser.username, TEST_PASSWORD);

    await user.click(await screen.findByRole('button', { name: 'Back' }));

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveValue(testUser.username);
  });
});
