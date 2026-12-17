import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import i18n from '../../i18n/i18n';
import type { Role, SystemSettingsUpdateRequest } from '../../api/types';

const SWITCH = 'Allow new users to register';

const renderSystemSettings = async (role: Role = 'USER') => {
  mockApi.session = true;
  mockApi.user = { ...mockApi.user, role };
  const result = renderWithProviders(<AppRoutes />, { route: '/settings/system' });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

const registrationSwitch = () => screen.findByRole('switch', { name: SWITCH });

/** Records the bodies sent to PATCH /settings, passing them on to the fake API. */
const capturePatches = () => {
  const bodies: SystemSettingsUpdateRequest[] = [];
  server.use(
    http.patch(api('/settings'), async ({ request }) => {
      bodies.push((await request.clone().json()) as SystemSettingsUpdateRequest);
      return undefined;
    }),
  );
  return bodies;
};

describe('SystemSettingsPage', () => {
  it.each(['USER', 'MOD'] as const)(
    'shows a %s the settings greyed out, saying only administrators can change them',
    async (role) => {
      await renderSystemSettings(role);

      const toggle = await registrationSwitch();
      expect(toggle).toBeChecked();
      expect(toggle).toBeDisabled();
      expect(toggle).toHaveAccessibleDescription(
        'When this is off, registering is greyed out and only existing users can log in.',
      );
      expect(screen.getByText(/only administrators can change them/i)).toBeVisible();
    },
  );

  it('shows that registration is off', async () => {
    mockApi.settings = { ...mockApi.settings, registrationEnabled: false };
    await renderSystemSettings();

    expect(await registrationSwitch()).not.toBeChecked();
  });

  it('lets an admin turn registration off and on again', async () => {
    const patches = capturePatches();
    const { user } = await renderSystemSettings('ADMIN');
    const toggle = await registrationSwitch();
    expect(toggle).toBeEnabled();
    expect(screen.queryByText(/only administrators/i)).not.toBeInTheDocument();

    await user.click(toggle);

    await expect.poll(() => mockApi.settings.registrationEnabled).toBe(false);
    expect(await registrationSwitch()).not.toBeChecked();
    expect(await registrationSwitch()).toBeEnabled();

    await user.click(await registrationSwitch());

    await expect.poll(() => mockApi.settings.registrationEnabled).toBe(true);
    expect(await registrationSwitch()).toBeChecked();
    expect(patches).toEqual([{ registrationEnabled: false }, { registrationEnabled: true }]);
  });

  it('shows the new value at once, and greys the switch out while it is saved', async () => {
    let respond = () => {};
    server.use(
      http.patch(
        api('/settings'),
        () => new Promise<undefined>((resolve) => (respond = () => resolve(undefined))),
      ),
    );
    await renderSystemSettings('ADMIN');
    const toggle = await registrationSwitch();

    fireEvent.click(toggle);

    expect(toggle).not.toBeChecked();
    await waitFor(() => expect(toggle).toBeDisabled());
    respond();
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).not.toBeChecked();
    expect(mockApi.settings.registrationEnabled).toBe(false);
  });

  it('keeps the setting and explains when the change is refused', async () => {
    // The admin's role was lowered since they logged in.
    const { user } = await renderSystemSettings('ADMIN');
    const toggle = await registrationSwitch();
    mockApi.user = { ...mockApi.user, role: 'USER' };

    await user.click(toggle);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the change. Only admins can change the system settings',
    );
    expect(await registrationSwitch()).toBeChecked();
    expect(mockApi.settings.registrationEnabled).toBe(true);
  });

  it('offers to retry when the settings cannot be loaded', async () => {
    let failing = true;
    server.use(
      http.get(api('/settings'), () =>
        failing ? HttpResponse.json({ message: 'Down' }, { status: 503 }) : undefined,
      ),
    );
    const { user } = await renderSystemSettings();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the system settings. Something went wrong on the server.',
    );
    failing = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await registrationSwitch()).toBeChecked();
  });

  it('shows others the currency greyed out', async () => {
    await renderSystemSettings('MOD');

    const currency = await screen.findByRole('combobox', { name: 'Currency' });
    expect(currency).toHaveValue('PLN – Polish Zloty');
    expect(currency).toBeDisabled();
    expect(currency).toHaveAccessibleDescription('The currency of prices on shopping lists.');
  });

  it('lets an admin pick the currency, found by its name', async () => {
    const patches = capturePatches();
    const { user } = await renderSystemSettings('ADMIN');
    const currency = await screen.findByRole('combobox', { name: 'Currency' });

    await user.clear(currency);
    await user.type(currency, 'euro');
    await user.click(await screen.findByRole('option', { name: 'EUR – Euro' }));

    await expect.poll(() => mockApi.settings.currency).toBe('EUR');
    expect(patches).toEqual([{ currency: 'EUR' }]);
    expect(screen.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR – Euro');
  });

  it('names the currencies in the app’s language', async () => {
    await i18n.changeLanguage('pl');
    mockApi.session = true;
    mockApi.user = { ...mockApi.user, role: 'ADMIN' };
    renderWithProviders(<AppRoutes />, { route: '/settings/system' });

    expect(await screen.findByRole('combobox', { name: 'Waluta' })).toHaveValue(
      'PLN – złoty polski',
    );
  });
});
