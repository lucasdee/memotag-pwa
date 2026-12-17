import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, errorResponse, mockApi, otherUsers } from '../../test/handlers';
import { renderWithProviders, waitForNoDialog } from '../../test/renderWithProviders';
import type { Role, UserWithRole } from '../../api/types';

const ME = 'Alice Liddell (@alice) (you)';
const BOB = 'Bob Builder (@bob)';
const [bob, carol] = otherUsers;

const renderSystemSettings = async (role: Role = 'ADMIN') => {
  mockApi.session = true;
  mockApi.user = { ...mockApi.user, role };
  const result = renderWithProviders(<AppRoutes />, { route: '/settings/system' });
  await screen.findByRole('switch', { name: 'Allow new users to register' });
  return result;
};

const rolePicker = (name: string) => screen.findByRole('combobox', { name });

describe('GlobalRoles', () => {
  it.each(['USER', 'MOD'] as const)('is not shown to a global %s', async (role) => {
    await renderSystemSettings(role);

    expect(screen.queryByRole('heading', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('lists the MODs and ADMINs with their roles, the admin included', async () => {
    mockApi.globalRoles[bob.uuid] = 'MOD';
    await renderSystemSettings();

    expect(screen.getByRole('heading', { name: 'Roles' })).toBeVisible();
    expect(await rolePicker(ME)).toHaveTextContent('ADMIN');
    expect(await rolePicker(BOB)).toHaveTextContent('MOD');
    expect(screen.queryByRole('combobox', { name: '@carol' })).not.toBeInTheDocument();
  });

  it('finds users of any role with a search, and says when none match', async () => {
    const { user } = await renderSystemSettings();
    await rolePicker(ME);

    await user.type(screen.getByRole('searchbox', { name: 'Find a user' }), 'CAR');
    expect(await rolePicker('@carol')).toHaveTextContent('USER');
    expect(screen.queryByRole('combobox', { name: ME })).not.toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Find a user' }), 'xyz');
    expect(await screen.findByText('No users found')).toBeVisible();
  });

  it('gives another user a role', async () => {
    const { user } = await renderSystemSettings();
    await user.type(screen.getByRole('searchbox', { name: 'Find a user' }), 'bob');

    await user.click(await rolePicker(BOB));
    await user.click(screen.getByRole('option', { name: 'MOD' }));

    await waitFor(() => expect(mockApi.globalRoles[bob.uuid]).toBe('MOD'));
    expect(await rolePicker(BOB)).toHaveTextContent('MOD');
  });

  it('asks before an admin changes their own role, then takes away what only admins may do', async () => {
    mockApi.globalRoles[carol.uuid] = 'ADMIN';
    const { user } = await renderSystemSettings();

    await user.click(await rolePicker(ME));
    await user.click(screen.getByRole('option', { name: 'MOD' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change your own role to MOD?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitForNoDialog();
    expect(mockApi.user.role).toBe('ADMIN');
    expect(await rolePicker(ME)).toHaveTextContent('ADMIN');

    await user.click(await rolePicker(ME));
    await user.click(screen.getByRole('option', { name: 'MOD' }));
    let rolesRequests = 0;
    server.use(
      http.get(api('/users/roles'), () => {
        rolesRequests++;
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Change my role' }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Roles' })).not.toBeInTheDocument(),
    );
    expect(mockApi.user.role).toBe('MOD');
    expect(screen.getByRole('switch', { name: 'Allow new users to register' })).toBeDisabled();
    // The list is only for admins: reloading it now would be refused.
    expect(rolesRequests).toBe(0);
  });

  it('shows why the only admin keeps the role', async () => {
    const { user } = await renderSystemSettings();

    await user.click(await rolePicker(ME));
    await user.click(screen.getByRole('option', { name: 'USER' }));
    await user.click(await screen.findByRole('button', { name: 'Change my role' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Could not change the role. The only admin can't be given another role; make someone else an admin first",
    );
    expect(await rolePicker(ME)).toHaveTextContent('ADMIN');
    expect(mockApi.user.role).toBe('ADMIN');
  });

  it('offers to retry when the roles cannot be loaded', async () => {
    server.use(
      http.get(
        api('/users/roles'),
        () => errorResponse(500, 'INTERNAL_ERROR', 'Internal server error'),
        { once: true },
      ),
    );
    const { user } = await renderSystemSettings();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Could not load the roles. Something went wrong on the server. Please try again.',
    );
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await rolePicker(ME)).toBeVisible();
  });

  it.each([
    [20, false],
    [21, true],
  ])('shows 20 of %i users, saying there are others: %s', async (count, more) => {
    const mods = (limit: number): UserWithRole[] =>
      Array.from({ length: Math.min(count, limit) }, (_, i) => ({
        uuid: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        username: `mod${String(i).padStart(2, '0')}`,
        displayName: null,
        role: 'MOD',
      }));
    server.use(
      http.get(api('/users/roles'), ({ request }) =>
        HttpResponse.json(mods(Number(new URL(request.url).searchParams.get('limit')))),
      ),
    );
    await renderSystemSettings();

    expect(await rolePicker('@mod19')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: '@mod20' })).not.toBeInTheDocument();
    expect(
      screen.queryByText('Only the first 20 users are shown. Search to find the others.') !== null,
    ).toBe(more);
  });
});
