import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../../App';
import { server } from '../../test/server';
import { api, mockApi } from '../../test/handlers';
import {
  currentLocation,
  renderWithProviders,
  waitForNoDialog,
} from '../../test/renderWithProviders';
import { stubScreenWidth } from '../../test/matchMedia';
import { stubBattery, stubBatteryRefused, unstubBattery } from '../../test/battery';
import { SHOW_BATTERY_KEY, SHOW_CLOCK_KEY } from '../../hooks/useStoredFlag';
import { readMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';

/** The icon each navigation entry shows, by the test id MUI gives its icons. */
const icons = [
  ['Home', 'HomeIcon'],
  ['Memos', 'StickyNote2Icon'],
  ['Shopping', 'ShoppingCartIcon'],
  ['Settings', 'SettingsIcon'],
  ['Log out', 'LogoutIcon'],
];

const renderSignedIn = async () => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route: '/memos' });
  await screen.findByRole('heading', { name: 'My memos' });
  return result;
};

/** The dialog Log out opens on a page without unsaved changes. */
const logOutDialog = () => screen.findByRole('dialog', { name: 'Do you want to log out?' });

/** Answers Log out's question with Log out. */
const confirmLogout = async (user: Awaited<ReturnType<typeof renderSignedIn>>['user']) =>
  user.click(within(await logOutDialog()).getByRole('button', { name: 'Log out' }));

describe('AppLayout', () => {
  it('shows the app bar with navigation above the page', async () => {
    await renderSignedIn();

    expect(
      within(screen.getByRole('banner')).getByRole('img', { name: 'Memotag' }),
    ).toHaveAttribute('src', '/logo.svg');
    expect(screen.getByRole('link', { name: 'Memos' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveClass('active');
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'My memos' }),
    );
  });

  it.each(['Memotag', 'Home'])('goes to the Welcome page from the %s link', async (name) => {
    const { user } = await renderSignedIn();

    await user.click(within(screen.getByRole('banner')).getByRole('link', { name }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Alice Liddell!' }),
    ).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/home');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('active');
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

  it('navigates to the shopping lists', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('link', { name: 'Shopping' }));

    expect(await screen.findByRole('heading', { name: 'Shopping lists' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shopping' })).toHaveClass('active');
  });

  it('navigates to the settings, which open on the Profile tab', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('link', { name: 'Settings' }));

    expect(await screen.findByRole('tabpanel', { name: 'Profile' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent('/settings/profile');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Memos' })).not.toHaveClass('active');
  });

  it('asks before logging out, then returns to the home screen', async () => {
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await logOutDialog()).toHaveTextContent(
      'To use Memotag again on this device, you’ll need to log in.',
    );
    await user.click(within(await logOutDialog()).getByRole('button', { name: 'Cancel' }));

    await waitForNoDialog();
    expect(screen.getByRole('heading', { name: 'My memos' })).toBeInTheDocument();
    expect(mockApi.session).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await confirmLogout(user);

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/$/);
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
    await confirmLogout(user);

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(readMemoDraft(mockApi.user.uuid, null)).toBeNull();
    expect(readMemoDraft('someone-else', null)).toEqual(draft);
  });

  it('returns to the home screen even when the logout request fails', async () => {
    server.use(http.post(api('/auth/logout'), () => HttpResponse.error()));
    const { user } = await renderSignedIn();

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await confirmLogout(user);

    expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(currentLocation()).toHaveTextContent(/^\/$/);
  });

  describe('on a phone', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('puts the navigation and Log out in a menu', async () => {
      stubScreenWidth(360);
      const { user } = await renderSignedIn();
      const banner = screen.getByRole('banner');
      // Only the logo.
      expect(within(banner).getByRole('link')).toHaveAccessibleName('Memotag');
      expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();

      const menuButton = within(banner).getByRole('button', { name: 'Menu' });
      await user.click(menuButton);

      const menu = screen.getByRole('menu');
      expect(menuButton).toHaveAttribute('aria-expanded', 'true');
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent),
      ).toEqual(['Home', 'Memos', 'Shopping', 'Settings', 'Log out']);
      expect(within(menu).getByRole('menuitem', { name: 'Memos' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      for (const [name, icon] of icons) {
        expect(within(menu).getByRole('menuitem', { name })).toContainElement(
          within(menu).getByTestId(icon),
        );
      }

      await user.click(within(menu).getByRole('menuitem', { name: 'Settings' }));

      expect(await screen.findByRole('tabpanel', { name: 'Profile' })).toBeInTheDocument();
      expect(currentLocation()).toHaveTextContent('/settings/profile');
      await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    });

    it('logs out from the menu', async () => {
      stubScreenWidth(360);
      const { user } = await renderSignedIn();

      await user.click(screen.getByRole('button', { name: 'Menu' }));
      await user.click(screen.getByRole('menuitem', { name: 'Log out' }));
      expect(mockApi.session).toBe(true);
      await confirmLogout(user);

      expect(await screen.findByRole('link', { name: 'Register' })).toBeInTheDocument();
      expect(currentLocation()).toHaveTextContent(/^\/$/);
      expect(mockApi.session).toBe(false);
    });

    it('keeps the links in the bar on wider screens', async () => {
      // 900 px is the narrowest screen that gets the links.
      stubScreenWidth(900);
      await renderSignedIn();

      expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    });
  });

  describe('date, time and battery', () => {
    /** The battery line of the bar, by its spoken label. */
    const battery = (name: RegExp) =>
      within(screen.getByRole('banner')).findByRole('img', { name });
    const clock = () => screen.getByRole('banner').querySelector('time');

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      unstubBattery();
    });

    it('shows neither until they are turned on', async () => {
      stubScreenWidth(360, { touch: true });
      stubBattery(0.87);
      await renderSignedIn();

      expect(clock()).not.toBeInTheDocument();
      expect(within(screen.getByRole('banner')).queryByText('87%')).not.toBeInTheDocument();
    });

    it('shows the date and time, and moves on with the clock', async () => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
      vi.setSystemTime(new Date(2026, 11, 13, 14, 5, 30));
      localStorage.setItem(SHOW_CLOCK_KEY, 'on');
      await renderSignedIn();

      expect(clock()).toHaveTextContent(/^Dec 13, 2:05\sPM$/);
      // The fake clock runs on with real time, so check the minute rather than the instant.
      const shown = new Date(clock()!.getAttribute('dateTime')!);
      expect([shown.getHours(), shown.getMinutes()]).toEqual([14, 5]);

      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(clock()).toHaveTextContent(/^Dec 13, 2:06\sPM$/);
    });

    it('shows the battery level on a phone, with an icon for it, kept up to date', async () => {
      stubScreenWidth(360, { touch: true });
      const device = stubBattery(0.87);
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      await renderSignedIn();

      const line = await battery(/^Battery 87%$/);
      expect(line).toHaveTextContent('87%');
      expect(within(line).getByTestId('Battery80Icon')).toBeInTheDocument();
      expect(clock()).not.toBeInTheDocument();

      act(() => device.set({ level: 0.15 }));
      expect(await battery(/^Battery 15%$/)).toContainElement(
        screen.getByTestId('BatteryAlertIcon'),
      );

      act(() => device.set({ charging: true }));
      expect(await battery(/^Battery 15%, charging$/)).toContainElement(
        screen.getByTestId('BatteryCharging20Icon'),
      );
    });

    it('shows the battery above the date and time', async () => {
      stubScreenWidth(360, { touch: true });
      stubBattery(1);
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      localStorage.setItem(SHOW_CLOCK_KEY, 'on');
      await renderSignedIn();

      const line = await battery(/^Battery 100%$/);
      expect(line.compareDocumentPosition(clock()!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it.each([
      ['after Log out on a wide screen', 1024, 'Log out', Node.DOCUMENT_POSITION_PRECEDING],
      ['before the menu on a phone', 360, 'Menu', Node.DOCUMENT_POSITION_FOLLOWING],
    ])('shows the date and time %s', async (_, width, button, position) => {
      stubScreenWidth(width);
      localStorage.setItem(SHOW_CLOCK_KEY, 'on');
      await renderSignedIn();

      const control = within(screen.getByRole('banner')).getByRole('button', { name: button });
      expect(clock()!.compareDocumentPosition(control)).toBe(position);
    });

    it('keeps the battery on a phone turned sideways', async () => {
      stubScreenWidth(740, { touch: true });
      stubBattery(0.87);
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      await renderSignedIn();

      expect(await battery(/^Battery 87%$/)).toHaveTextContent('87%');
    });

    it('shows a laptop’s battery, but not at 100% and charging, as a PC without one reports', async () => {
      stubScreenWidth(1024);
      const device = stubBattery(1, true);
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      await renderSignedIn();
      const shown = () =>
        within(screen.getByRole('banner')).queryByRole('img', { name: /Battery/ });

      // Let the browser's answer arrive, or there would be no battery yet either way.
      await act(async () => {});
      expect(shown()).toBeNull();

      act(() => device.set({ charging: false }));
      expect(shown()).toHaveAccessibleName('Battery 100%');

      act(() => device.set({ level: 0.99, charging: true }));
      expect(shown()).toHaveAccessibleName('Battery 99%, charging');
    });

    it('shows a full battery that is charging on a phone, which always has one', async () => {
      stubScreenWidth(360, { touch: true });
      stubBattery(1, true);
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      await renderSignedIn();

      expect(await battery(/^Battery 100%, charging$/)).toBeInTheDocument();
    });

    it('shows no battery when the browser refuses to report it', async () => {
      stubScreenWidth(360, { touch: true });
      stubBatteryRefused();
      localStorage.setItem(SHOW_BATTERY_KEY, 'on');
      await renderSignedIn();

      expect(within(screen.getByRole('banner')).queryByRole('img', { name: /Battery/ })).toBeNull();
    });
  });
});
