import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useAuth } from '../../auth/useAuth';
import i18n from '../../i18n/i18n';
import ChangePasswordDialog from '../ChangePasswordDialog';
import { server } from '../../test/server';
import { TEST_PASSWORD, api, mockApi, testUser } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';

const NEW_PASSWORD = 'Battery-Staple-9';

beforeEach(() => {
  mockApi.session = true;
});

/** Shows the auth state next to the dialog, which needs a signed-in user. */
const Status = () => <p>status: {useAuth().status}</p>;

const renderDialog = async (open = true) => {
  const onClose = vi.fn();
  const onChanged = vi.fn();
  const result = renderWithProviders(
    <>
      <Status />
      <ChangePasswordDialog open={open} user={testUser} onClose={onClose} onChanged={onChanged} />
    </>,
  );
  await screen.findByText('status: authenticated');
  return { ...result, onClose, onChanged };
};

const dialog = () => screen.getByRole('dialog');
const field = (label: string) => within(dialog()).getByLabelText(label);
const submit = () => within(dialog()).getByRole('button', { name: 'Change password' });

/** Fills in the three fields, leaving out the empty ones, and submits. */
const fillAndSubmit = async (
  user: Awaited<ReturnType<typeof renderDialog>>['user'],
  current: string,
  next: string,
  confirm = next,
) => {
  if (current) await user.type(field('Current password'), current);
  if (next) await user.type(field('New password'), next);
  if (confirm) await user.type(field('Confirm new password'), confirm);
  await user.click(submit());
};

describe('ChangePasswordDialog', () => {
  it('is closed when not open', async () => {
    await renderDialog(false);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the password rules, and that this device stays signed in', async () => {
    await renderDialog();

    expect(within(dialog()).getByRole('heading', { name: 'Change your password' })).toBeVisible();
    expect(field('New password')).toHaveAccessibleDescription(/^At least 12 characters/);
    const signOut = within(dialog()).getByRole('checkbox', { name: 'Sign out other devices' });
    expect(signOut).toBeChecked();
    expect(signOut).toHaveAccessibleDescription('This device stays signed in.');
  });

  it('tells password managers which login the new password belongs to', async () => {
    await renderDialog();

    const username = document.querySelector('input[autocomplete="username"]');
    expect(username).toHaveValue('alice');
    expect(username).not.toBeVisible();
  });

  it('changes the password and signs out the other devices', async () => {
    const { user, onChanged } = await renderDialog();

    await fillAndSubmit(user, TEST_PASSWORD, NEW_PASSWORD);

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledExactlyOnceWith(true));
    expect(mockApi.password).toBe(NEW_PASSWORD);
    expect(mockApi.signedOutOtherDevices).toBe(true);
    expect(mockApi.passwordChangedEmails).toEqual(['en']);
    expect(screen.getByText('status: authenticated')).toBeInTheDocument();
  });

  it('has the API email the change in the language the app is in', async () => {
    const { user, onChanged } = await renderDialog();
    await user.type(field('Current password'), TEST_PASSWORD);
    await user.type(field('New password'), NEW_PASSWORD);
    await user.type(field('Confirm new password'), NEW_PASSWORD);

    await act(() => i18n.changeLanguage('pl'));
    await user.click(within(dialog()).getByRole('button', { name: 'Zmień hasło' }));

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(mockApi.passwordChangedEmails).toEqual(['pl']);
  });

  it('keeps the other devices signed in when asked to', async () => {
    const { user, onChanged } = await renderDialog();

    await user.click(within(dialog()).getByRole('checkbox', { name: 'Sign out other devices' }));
    await fillAndSubmit(user, TEST_PASSWORD, NEW_PASSWORD);

    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledExactlyOnceWith(false));
    expect(mockApi.signedOutOtherDevices).toBe(false);
  });

  it('checks every field before sending anything', async () => {
    const { user, onChanged } = await renderDialog();

    await fillAndSubmit(user, '', 'Hi-alice-2024', 'something else');

    expect(field('Current password')).toHaveAccessibleDescription('Please enter your password');
    expect(field('New password')).toHaveAccessibleDescription(
      "Please provide a password that doesn't contain your username or the first part of your email address",
    );
    expect(field('Confirm new password')).toHaveAccessibleDescription('The passwords do not match');
    expect(mockApi.password).toBe(TEST_PASSWORD);
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('shows a wrong current password on its field', async () => {
    const { user, onChanged } = await renderDialog();

    await fillAndSubmit(user, 'wrong-password', NEW_PASSWORD);

    expect(await within(dialog()).findByText('Incorrect password')).toBeInTheDocument();
    expect(field('Current password')).toHaveAccessibleDescription('Incorrect password');
    expect(within(dialog()).queryByRole('alert')).not.toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('shows a new password the API finds too common on its field', async () => {
    const { user } = await renderDialog();

    await fillAndSubmit(user, TEST_PASSWORD, 'Password123!');

    const message = 'This password is too common, please choose another one';
    expect(await within(dialog()).findByText(message)).toBeInTheDocument();
    expect(field('New password')).toHaveAccessibleDescription(message);
    expect(mockApi.password).toBe(TEST_PASSWORD);
  });

  it('shows a network failure above the fields', async () => {
    server.use(http.put(api('/auth/password'), () => HttpResponse.error()));
    const { user } = await renderDialog();

    await fillAndSubmit(user, TEST_PASSWORD, NEW_PASSWORD);

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });

  it('closes on Cancel without changing anything', async () => {
    const { user, onClose } = await renderDialog();

    await user.type(field('Current password'), TEST_PASSWORD);
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(mockApi.password).toBe(TEST_PASSWORD);
  });
});
