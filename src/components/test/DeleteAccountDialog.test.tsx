import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useAuth } from '../../auth/useAuth';
import DeleteAccountDialog from '../DeleteAccountDialog';
import { server } from '../../test/server';
import { TEST_PASSWORD, api, mockApi, seedMemo } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { readMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';

beforeEach(() => {
  mockApi.session = true;
});

/** Shows the auth state next to the dialog, which needs a signed-in user. */
const Status = () => {
  const { status, signedOutBy } = useAuth();
  return (
    <p>
      status: {status}, signed out by: {signedOutBy ?? 'nothing'}
    </p>
  );
};

const renderDialog = async (open = true) => {
  const onClose = vi.fn();
  const result = renderWithProviders(
    <>
      <Status />
      <DeleteAccountDialog open={open} onClose={onClose} />
    </>,
  );
  await screen.findByText(/status: authenticated/);
  return { ...result, onClose };
};

const dialog = () => screen.getByRole('dialog');
const password = () => within(dialog()).getByLabelText(/Password/);
const confirm = () => within(dialog()).getByRole('button', { name: 'Delete account' });

describe('DeleteAccountDialog', () => {
  it('is closed when not open', async () => {
    await renderDialog(false);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says what gets deleted and that it can’t be undone', async () => {
    await renderDialog();

    expect(within(dialog()).getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
    expect(within(dialog()).getByText(/the memos you wrote, for everyone/)).toBeInTheDocument();
    expect(within(dialog()).getByText(/can’t be undone/)).toBeInTheDocument();
  });

  it('can only be confirmed once a password is typed', async () => {
    const { user } = await renderDialog();
    expect(confirm()).toBeDisabled();

    await user.type(password(), 'x');

    expect(confirm()).toBeEnabled();
  });

  it('deletes the account with the password and signs out', async () => {
    seedMemo();
    const { user } = await renderDialog();

    await user.type(password(), TEST_PASSWORD);
    await user.click(confirm());

    expect(
      await screen.findByText('status: anonymous, signed out by: deleted'),
    ).toBeInTheDocument();
    expect(mockApi.accountDeleted).toBe(true);
  });

  it('removes the user’s kept memo drafts from this device', async () => {
    const userUuid = mockApi.user.uuid;
    saveMemoDraft(userUuid, null, {
      values: { title: 'Mine', content: '', tags: [] },
      base: { title: '', content: '', tags: [] },
      savedAt: '2026-12-03T10:00:00.000Z',
    });
    const { user } = await renderDialog();

    await user.type(password(), TEST_PASSWORD);
    await user.click(confirm());

    expect(await screen.findByText(/signed out by: deleted/)).toBeInTheDocument();
    expect(readMemoDraft(userUuid, null)).toBeNull();
  });

  it('deletes on Enter in the password field', async () => {
    const { user } = await renderDialog();

    await user.type(password(), `${TEST_PASSWORD}{Enter}`);

    await vi.waitFor(() => expect(mockApi.accountDeleted).toBe(true));
  });

  it('shows a wrong password, and stays signed in', async () => {
    const { user } = await renderDialog();

    await user.type(password(), 'wrong-password');
    await user.click(confirm());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Incorrect password');
    expect(mockApi.accountDeleted).toBe(false);
    expect(screen.getByText(/status: authenticated/)).toBeInTheDocument();
  });

  it('shows a network failure', async () => {
    server.use(http.delete(api('/users/me'), () => HttpResponse.error()));
    const { user } = await renderDialog();

    await user.type(password(), TEST_PASSWORD);
    await user.click(confirm());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });

  it('closes on Cancel without deleting', async () => {
    const { user, onClose } = await renderDialog();

    await user.type(password(), TEST_PASSWORD);
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(mockApi.accountDeleted).toBe(false);
  });
});
