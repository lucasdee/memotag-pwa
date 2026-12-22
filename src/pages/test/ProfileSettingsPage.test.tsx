import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import i18n from '../../i18n/i18n';
import { server } from '../../test/server';
import { TEST_PASSWORD, api, errorResponse, mockApi, testUser } from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';

beforeEach(() => {
  mockApi.session = true;
});

const renderProfile = async (route = '/settings/profile') => {
  const result = renderWithProviders(<AppRoutes />, { route });
  await screen.findByRole('heading', { name: 'Alice Liddell', level: 2 });
  return result;
};

/** The value shown under a label of the details list. */
const valueOf = (label: string) => screen.getByText(label).nextElementSibling;

const currencyField = () => screen.getByRole('combobox', { name: 'Currency' });

describe('ProfileSettingsPage', () => {
  it('is the first tab of the settings, and where /settings opens', async () => {
    await renderProfile('/settings');

    expect(currentLocation()).toHaveTextContent('/settings/profile');
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveTextContent('Profile');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the user’s account details', async () => {
    await renderProfile();

    expect(screen.getByText('@alice')).toBeInTheDocument();
    expect(valueOf('Email')).toHaveTextContent('alice@example.com');
    expect(valueOf('Role')).toHaveTextContent('USER');
    expect(valueOf('Member since')).toHaveTextContent('2026');
    expect(valueOf('User ID')).toHaveTextContent(testUser.uuid);
    expect(screen.queryByRole('link', { name: 'My memos' })).toBeNull();
  });

  it('uses the username when there is no display name', async () => {
    mockApi.user = { ...testUser, displayName: null, username: 'bob' };
    renderWithProviders(<AppRoutes />, { route: '/settings/profile' });

    expect(await screen.findByRole('heading', { name: 'bob', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('changes the display name, checking its length first', async () => {
    const { user } = await renderProfile();
    const field = screen.getByLabelText('Display name (optional)');
    expect(field).toHaveValue('Alice Liddell');

    await user.clear(field);
    await user.type(field, 'a'.repeat(65));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      screen.getByText('Please provide a display name that is at most 64 characters long'),
    ).toBeVisible();

    await user.clear(field);
    await user.type(field, 'Ally');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved.')).toBeVisible();
    expect(mockApi.user.displayName).toBe('Ally');
    expect(screen.getByRole('heading', { name: 'Ally', level: 2 })).toBeInTheDocument();
  });

  it('changes the default currency of new lists, found by its name', async () => {
    const { user } = await renderProfile();
    expect(currencyField()).toHaveValue('PLN – Polish Zloty');
    expect(currencyField()).toHaveAccessibleDescription(
      'The currency of the shopping lists you create. Lists you already have keep theirs.',
    );

    await user.clear(currencyField());
    await user.type(currencyField(), 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));

    await vi.waitFor(() => expect(mockApi.user.currency).toBe('EUR'));
    expect(currencyField()).toHaveValue('EUR – Euro');
  });

  it('keeps the currency it had, and says why, when the change is refused', async () => {
    server.use(
      http.patch(api('/users/me'), () =>
        errorResponse(500, 'INTERNAL_ERROR', 'Internal server error'),
      ),
    );
    const { user } = await renderProfile();

    await user.clear(currencyField());
    await user.type(currencyField(), 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the change. Something went wrong on the server.',
    );
    expect(currencyField()).toHaveValue('PLN – Polish Zloty');
  });

  it('names the currencies in the app’s language', async () => {
    await i18n.changeLanguage('pl');
    renderWithProviders(<AppRoutes />, { route: '/settings/profile' });

    expect(await screen.findByRole('combobox', { name: 'Waluta' })).toHaveValue(
      'PLN – złoty polski',
    );
  });

  it.each([
    [true, 'Your password has been changed, and your other devices have been signed out.'],
    [false, 'Your password has been changed.'],
  ])(
    'changes the password in a dialog, and says so (signing out others: %s)',
    async (signOut, message) => {
      const { user } = await renderProfile();

      await user.click(screen.getByRole('button', { name: 'Change password' }));
      const dialog = screen.getByRole('dialog');
      if (!signOut) await user.click(within(dialog).getByRole('checkbox'));
      await user.type(within(dialog).getByLabelText('Current password'), TEST_PASSWORD);
      await user.type(within(dialog).getByLabelText('New password'), 'Battery-Staple-9');
      await user.type(within(dialog).getByLabelText('Confirm new password'), 'Battery-Staple-9');
      await user.click(within(dialog).getByRole('button', { name: 'Change password' }));

      expect(await screen.findByText(message)).toBeInTheDocument();
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(mockApi.password).toBe('Battery-Staple-9');
    },
  );

  it('still says the password changed when the dialog was closed while it was saved', async () => {
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.put(api('/auth/password'), async () => {
        await answered;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = await renderProfile();

    await user.click(screen.getByRole('button', { name: 'Change password' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Current password'), TEST_PASSWORD);
    await user.type(within(dialog).getByLabelText('New password'), 'Battery-Staple-9');
    await user.type(within(dialog).getByLabelText('Confirm new password'), 'Battery-Staple-9');
    await user.click(within(dialog).getByRole('button', { name: 'Change password' }));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    answer();

    expect(
      await screen.findByText(
        'Your password has been changed, and your other devices have been signed out.',
      ),
    ).toBeInTheDocument();
  });

  it('opens the delete account dialog, which Cancel closes', async () => {
    const { user } = await renderProfile();

    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockApi.accountDeleted).toBe(false);
  });
});
