import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { stubScreenWidth } from '../../test/matchMedia';
import { readMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';

/** The icon each navigation entry shows, by the test id MUI gives its icons. */
const icons = [
  ['Profile', 'AccountCircleIcon'],
  ['Memos', 'StickyNote2Icon'],
  ['Settings', 'SettingsIcon'],
  ['Log out', 'LogoutIcon'],
];

const renderSignedIn = async () => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route: '/profile' });
  await screen.findByRole('heading', { name: 'Alice Liddell' });
  return result;
};

describe('AppLayout', () => {
  it('shows the app bar with navigation above the page', async () => {
    await renderSignedIn();

    expect(
      within(screen.getByRole('banner')).getByRole('img', { name: 'Memotag' }),
    ).toHaveAttribute('src', '/logo.svg');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Memos' })).not.toHaveClass('active');
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Alice Liddell' }),
    );
  });

  it('shows an icon with each link and Log out', async () => {
    await renderSignedIn();
    const banner = screen.getByRole('banner');

    for (const [name, icon] of icons) {
      const role = name === 'Log out' ? 'button' : 'link';
      expect(within(banner).getByRole(role, { name })).toContainElement(
        within(banner).getByTestId(icon),
      );
    }
  });

  it('navigates to the memos', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('link', { name: 'Memos' }));

    expect(await screen.findByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Memos' })).toHaveClass('active');
  });

  it('navigates to the settings, which open on the Local tab', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('link', { name: 'Settings' }));

    expect(await screen.findByRole('tabpanel', { name: 'Local' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/settings/local');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Profile' })).not.toHaveClass('active');
  });

  it('logs out and returns to the home screen', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    expect(mockApi.session).toBe(false);
  });

  it('removes the user’s kept memo drafts from this device on logout', async () => {
    const draft = {
      values: { title: 'Mine', content: '', tags: [] },
      base: { title: '', content: '', tags: [] },
      savedAt: '2026-12-03T10:00:00.000Z',
    };
    saveMemoDraft(mockApi.user.uuid, null, draft);
    saveMemoDraft('someone-else', null, draft);
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(readMemoDraft(mockApi.user.uuid, null)).toBeNull();
    expect(readMemoDraft('someone-else', null)).toEqual(draft);
  });

  it('returns to the home screen even when the logout request fails', async () => {
    server.use(http.post(api('/auth/logout'), () => HttpResponse.error()));
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  describe('on a phone', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('puts the navigation and Log out in a menu', async () => {
      stubScreenWidth(360);
      const { user } = await renderSignedIn();
      const banner = screen.getByRole('banner');
      expect(within(banner).queryByRole('link')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();

      const menuButton = within(banner).getByRole('button', { name: 'Menu' });
      await user.click(menuButton);

      const menu = screen.getByRole('menu');
      expect(menuButton).toHaveAttribute('aria-expanded', 'true');
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent),
      ).toEqual(['Profile', 'Memos', 'Settings', 'Log out']);
      expect(within(menu).getByRole('menuitem', { name: 'Profile' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      for (const [name, icon] of icons) {
        expect(within(menu).getByRole('menuitem', { name })).toContainElement(
          within(menu).getByTestId(icon),
        );
      }

      await user.click(within(menu).getByRole('menuitem', { name: 'Settings' }));

      expect(await screen.findByRole('tabpanel', { name: 'Local' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent('/settings/local');
      await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    });

    it('logs out from the menu', async () => {
      stubScreenWidth(360);
      const { user } = await renderSignedIn();

      await user.click(screen.getByRole('button', { name: 'Menu' }));
      await user.click(screen.getByRole('menuitem', { name: 'Log out' }));

      expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
      expect(mockApi.session).toBe(false);
    });

    it('keeps the links in the bar on wider screens', async () => {
      stubScreenWidth(600);
      await renderSignedIn();

      expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    });
  });
});
