import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi } from '../../test/handlers';
import { currentLocation, renderWithProviders } from '../../test/renderWithProviders';
import { THEME_PREFERENCE_KEY } from '../../theme/themePreference';
import { EDITOR_MODE_KEY } from '../../components/markdown/useEditorMode';
import { LANGUAGE_PREFERENCE_KEY } from '../../i18n/languagePreference';
import { stubBrowserLanguages } from '../../test/browserLanguages';
import { stubBattery, unstubBattery } from '../../test/battery';
import { stubScreenWidth } from '../../test/matchMedia';
import { stubWakeLock, unstubWakeLock } from '../../test/wakeLock';
import {
  KEEP_SCREEN_ON_KEY,
  SCREEN_SAVER_BOUNCE_KEY,
  SCREEN_SAVER_BRIGHTNESS_KEY,
  SCREEN_SAVER_DELAY_KEY,
  SCREEN_SAVER_EXACT_KEY,
  SCREEN_SAVER_KEY,
  SCREEN_SAVER_SHOW_BEST_KEY,
  SCREEN_SAVER_SPEAK_KEY,
  SHOW_BATTERY_KEY,
  SHOW_CLOCK_KEY,
} from '../../hooks/useStoredFlag';

const renderSettings = async (route: string) => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

/** The labels of the pressed buttons of a switch. */
const pressedIn = (group: HTMLElement) =>
  within(group)
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);

/** The names of the tabs that are selected. */
const selectedTabs = () =>
  screen
    .getAllByRole('tab')
    .filter((tab) => tab.getAttribute('aria-selected') === 'true')
    .map((tab) => tab.textContent);

afterEach(() => vi.restoreAllMocks());

describe('SettingsPage', () => {
  it('opens on the Profile tab, the first one', async () => {
    await renderSettings('/settings');

    await screen.findByRole('tabpanel', { name: 'Profile' });
    expect(currentLocation()).toHaveTextContent(/^\/settings\/profile$/);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Profile',
      'Local',
      'System',
      'Categories',
      'Products',
    ]);
    expect(selectedTabs()).toEqual(['Profile']);
  });

  it('keeps this device’s settings on the Local tab', async () => {
    await renderSettings('/settings/local');

    const panel = await screen.findByRole('tabpanel', { name: 'Local' });
    expect(selectedTabs()).toEqual(['Local']);
    expect(within(panel).getByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(within(panel).getByText('These settings apply to this device only.')).toBeVisible();
  });

  it('picks the theme, starting from the system theme, and remembers it', async () => {
    const { user } = await renderSettings('/settings/local');
    const themes = screen.getByRole('group', { name: 'Theme' });
    const pressed = () =>
      within(themes)
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent);

    expect(
      within(themes)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['System', 'Light', 'Dark', 'Extra dark']);
    expect(pressed()).toEqual(['System']);

    await user.click(within(themes).getByRole('button', { name: 'Extra dark' }));
    expect(pressed()).toEqual(['Extra dark']);
    expect(localStorage.getItem(THEME_PREFERENCE_KEY)).toBe('extraDark');

    // Clicking the current theme again keeps it.
    await user.click(within(themes).getByRole('button', { name: 'Extra dark' }));
    expect(pressed()).toEqual(['Extra dark']);
  });

  it('picks the editor mode, starting from Formatted, and remembers it', async () => {
    const { user } = await renderSettings('/settings/local');
    const modes = screen.getByRole('group', { name: 'Editor mode' });

    expect(modes).toHaveAccessibleDescription(
      'Memo content opens in this mode for editing. Switching modes in the editor changes it too.',
    );
    expect(
      within(modes)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Formatted', 'Markdown']);
    expect(pressedIn(modes)).toEqual(['Formatted']);

    await user.click(within(modes).getByRole('button', { name: 'Markdown' }));
    expect(pressedIn(modes)).toEqual(['Markdown']);
    expect(localStorage.getItem(EDITOR_MODE_KEY)).toBe('markdown');

    // Clicking the current mode again keeps it.
    await user.click(within(modes).getByRole('button', { name: 'Markdown' }));
    expect(pressedIn(modes)).toEqual(['Markdown']);
  });

  it('picks the language, starting from the browser’s, and remembers it', async () => {
    const { user } = await renderSettings('/settings/local');
    const languages = screen.getByRole('group', { name: 'Language' });

    expect(languages).toHaveAccessibleDescription(
      'System uses your browser’s language if Memotag has it, and English otherwise.',
    );
    expect(within(languages).getByRole('button', { name: 'System' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Each language is named in itself, and marked as such for screen readers.
    expect(within(languages).getByRole('button', { name: 'Polski' })).toHaveAttribute('lang', 'pl');

    await user.click(within(languages).getByRole('button', { name: 'Polski' }));

    expect(await screen.findByRole('heading', { name: 'Ustawienia' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Profil',
      'Lokalne',
      'Systemowe',
      'Kategorie',
      'Produkty',
    ]);
    const języki = screen.getByRole('group', { name: 'Język' });
    expect(within(języki).getByRole('button', { name: 'Polski' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBe('pl');
    expect(document.documentElement.lang).toBe('pl');

    await user.click(within(języki).getByRole('button', { name: 'English' }));

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)).toBe('en');
  });

  it('is in Polish for a browser that prefers Polish, while System is picked', async () => {
    stubBrowserLanguages(['pl-PL', 'en-US']);
    mockApi.session = true;
    renderWithProviders(<AppRoutes />, { route: '/settings/local' });

    const languages = await screen.findByRole('group', { name: 'Język' });
    expect(screen.getByRole('heading', { name: 'Ustawienia' })).toBeInTheDocument();
    expect(within(languages).getByRole('button', { name: 'Systemowy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows the version it runs: the commit it was built from and its date', async () => {
    await renderSettings('/settings/local');

    // The tests run as a fixed build (TEST_BUILD in vite.config.ts), not git's commit.
    expect(screen.getByText('Version abc1234, December 1, 2026')).toBeVisible();
  });

  it('shows the editor mode last chosen in an editor', async () => {
    localStorage.setItem(EDITOR_MODE_KEY, 'markdown');
    await renderSettings('/settings/local');

    expect(pressedIn(screen.getByRole('group', { name: 'Editor mode' }))).toEqual(['Markdown']);
  });

  describe('date, time and battery in the top bar', () => {
    const CLOCK = 'Show the date and time in the top bar';
    const BATTERY = 'Show the battery level in the top bar';

    afterEach(() => {
      vi.unstubAllGlobals();
      unstubBattery();
    });

    it('turns the date and time on and off, starting off, and remembers it', async () => {
      const { user } = await renderSettings('/settings/local');
      const toggle = screen.getByRole('switch', { name: CLOCK });
      const banner = screen.getByRole('banner');

      expect(toggle).not.toBeChecked();
      expect(toggle).toHaveAccessibleDescription(
        'Today’s date and the current time appear next to the menu.',
      );
      expect(banner.querySelector('time')).not.toBeInTheDocument();

      await user.click(toggle);
      expect(toggle).toBeChecked();
      expect(banner.querySelector('time')).toBeInTheDocument();
      expect(localStorage.getItem(SHOW_CLOCK_KEY)).toBe('on');

      await user.click(toggle);
      expect(banner.querySelector('time')).not.toBeInTheDocument();
      expect(localStorage.getItem(SHOW_CLOCK_KEY)).toBe('off');
    });

    it('turns the battery level on, on a phone whose browser reports it', async () => {
      stubScreenWidth(360, { touch: true });
      stubBattery(0.5);
      const { user } = await renderSettings('/settings/local');
      const toggle = screen.getByRole('switch', { name: BATTERY });

      expect(toggle).toBeEnabled();
      expect(toggle).not.toBeChecked();
      expect(toggle).toHaveAccessibleDescription(
        'Shown above the date and time. A computer at 100% and charging doesn’t show it, as one without a battery reports the same.',
      );

      await user.click(toggle);
      expect(
        await within(screen.getByRole('banner')).findByRole('img', { name: 'Battery 50%' }),
      ).toBeInTheDocument();
      expect(localStorage.getItem(SHOW_BATTERY_KEY)).toBe('on');
    });

    it('greys out the battery level where the browser doesn’t report it', async () => {
      await renderSettings('/settings/local');
      const toggle = screen.getByRole('switch', { name: BATTERY });

      expect(toggle).toBeDisabled();
      expect(toggle).toHaveAccessibleDescription('This browser doesn’t report the battery level.');
    });
  });

  describe('keep the screen on', () => {
    const KEEP_ON = 'Keep the screen on';

    afterEach(unstubWakeLock);

    it('keeps the screen on once turned on, starting off, and remembers it', async () => {
      const wakeLock = stubWakeLock();
      const { user } = await renderSettings('/settings/local');
      const toggle = screen.getByRole('switch', { name: KEEP_ON });

      expect(toggle).toBeEnabled();
      expect(toggle).not.toBeChecked();
      expect(toggle).toHaveAccessibleDescription(
        'While Memotag is open and in view, the screen stays on and the device doesn’t go into sleep mode.',
      );
      expect(wakeLock.request).not.toHaveBeenCalled();

      await user.click(toggle);
      expect(toggle).toBeChecked();
      await vi.waitFor(() => expect(wakeLock.held()).toBe(1));
      expect(localStorage.getItem(KEEP_SCREEN_ON_KEY)).toBe('on');

      await user.click(toggle);
      expect(wakeLock.held()).toBe(0);
      expect(localStorage.getItem(KEEP_SCREEN_ON_KEY)).toBe('off');
    });

    it('greys the switch out where the browser can’t keep the screen on', async () => {
      await renderSettings('/settings/local');
      const toggle = screen.getByRole('switch', { name: KEEP_ON });

      expect(toggle).toBeDisabled();
      expect(toggle).toHaveAccessibleDescription('This browser can’t keep the screen on.');
    });
  });

  describe('screen saver', () => {
    const toggle = () => screen.getByRole('switch', { name: 'Screen saver' });
    const delay = () => screen.getByRole('combobox', { name: 'Start after' });

    afterEach(() => {
      unstubWakeLock();
      vi.unstubAllGlobals();
    });

    it('can be turned on only while the screen is kept on', async () => {
      stubWakeLock();
      const { user } = await renderSettings('/settings/local');
      const keepOn = screen.getByRole('switch', { name: 'Keep the screen on' });

      expect(toggle()).toBeDisabled();
      expect(toggle()).not.toBeChecked();
      expect(toggle()).toHaveAccessibleDescription(
        'Turn on “Keep the screen on” to use the screen saver.',
      );
      expect(delay()).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled();

      await user.click(keepOn);
      // Still off: only no longer greyed out.
      expect(toggle()).toBeEnabled();
      expect(toggle()).not.toBeChecked();
      expect(toggle()).toHaveAccessibleDescription(/protects the screen from burn-in/);

      await user.click(toggle());
      expect(toggle()).toBeChecked();
      expect(localStorage.getItem(SCREEN_SAVER_KEY)).toBe('on');

      // Suspended with it, and back with it.
      await user.click(keepOn);
      expect(toggle()).toBeDisabled();
      expect(toggle()).not.toBeChecked();
      await user.click(keepOn);
      expect(toggle()).toBeChecked();
    });

    it('sets how bright its content is, 60% unless changed, also while it is off', async () => {
      const { user } = await renderSettings('/settings/local');
      const brightness = screen.getByRole('slider', { name: 'Brightness' });

      // Set while the screen saver is off too, for Preview.
      expect(toggle()).not.toBeChecked();
      expect(brightness).toBeEnabled();
      expect(brightness).toHaveValue('60');
      expect(brightness).toHaveAttribute('aria-valuetext', '60%');
      expect(brightness).toHaveAccessibleDescription(/^How bright the screen saver’s content is/);
      // Right below the screen saver's switch.
      const bounce = screen.getByRole('switch', { name: 'Bouncing logo' });
      expect(toggle().compareDocumentPosition(brightness)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(brightness.compareDocumentPosition(bounce)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

      brightness.focus();
      await user.keyboard('{ArrowLeft}');

      expect(brightness).toHaveAttribute('aria-valuetext', '50%');
      expect(localStorage.getItem(SCREEN_SAVER_BRIGHTNESS_KEY)).toBe('50');
    });

    it('bounces the logo once turned on, with its own settings shown only then', async () => {
      // A browser that can speak.
      vi.stubGlobal('speechSynthesis', {});
      const { user } = await renderSettings('/settings/local');
      const bounce = screen.getByRole('switch', { name: 'Bouncing logo' });
      const best = () => screen.queryByRole('switch', { name: 'Show the best scores' });
      const exact = () => screen.queryByRole('switch', { name: 'Count only exact corner hits' });
      const speak = () => screen.queryByRole('switch', { name: 'Read out corner hits' });

      // Set while the screen saver is off too, for Preview.
      expect(bounce).toBeEnabled();
      expect(bounce).not.toBeChecked();
      expect(best()).not.toBeInTheDocument();
      expect(exact()).not.toBeInTheDocument();
      expect(speak()).not.toBeInTheDocument();
      // Below the screen saver's switch and above the time.
      expect(toggle().compareDocumentPosition(bounce)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(bounce.compareDocumentPosition(delay())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

      await user.click(bounce);
      expect(localStorage.getItem(SCREEN_SAVER_BOUNCE_KEY)).toBe('on');
      expect(best()).toBeChecked();
      expect(best()).toHaveAccessibleDescription(/^The fewest bounces between two corner hits/);
      expect(exact()).not.toBeChecked();
      expect(exact()).toHaveAccessibleDescription(/have best scores of their own/);
      expect(speak()).toBeEnabled();
      expect(speak()).not.toBeChecked();
      expect(speak()).toHaveAccessibleDescription(/^Says each corner hit out loud/);

      await user.click(best()!);
      await user.click(exact()!);
      await user.click(speak()!);
      expect(localStorage.getItem(SCREEN_SAVER_SHOW_BEST_KEY)).toBe('off');
      expect(localStorage.getItem(SCREEN_SAVER_EXACT_KEY)).toBe('on');
      expect(localStorage.getItem(SCREEN_SAVER_SPEAK_KEY)).toBe('on');

      await user.click(bounce);
      expect(best()).not.toBeInTheDocument();
      expect(exact()).not.toBeInTheDocument();
      expect(speak()).not.toBeInTheDocument();
    });

    it('greys out reading corner hits out where the browser can’t speak, and says why', async () => {
      localStorage.setItem(SCREEN_SAVER_BOUNCE_KEY, 'on');
      await renderSettings('/settings/local');
      const speak = screen.getByRole('switch', { name: 'Read out corner hits' });

      expect(speak).toBeDisabled();
      expect(speak).toHaveAccessibleDescription('This browser can’t read text out loud.');
    });

    it('starts after 5 minutes, or another time from the list', async () => {
      stubWakeLock();
      localStorage.setItem(KEEP_SCREEN_ON_KEY, 'on');
      localStorage.setItem(SCREEN_SAVER_KEY, 'on');
      const { user } = await renderSettings('/settings/local');
      expect(delay()).toHaveTextContent('5 minutes');

      await user.click(delay());
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        '1 minute',
        '2 minutes',
        '5 minutes',
        '10 minutes',
        '15 minutes',
        '30 minutes',
        '1 hour',
        '2 hours',
        '4 hours',
      ]);
      await user.click(screen.getByRole('option', { name: '2 hours' }));

      expect(delay()).toHaveTextContent('2 hours');
      expect(localStorage.getItem(SCREEN_SAVER_DELAY_KEY)).toBe('120');
    });

    it('says why it can’t be turned on where the browser can’t keep the screen on', async () => {
      await renderSettings('/settings/local');

      expect(toggle()).toBeDisabled();
      expect(toggle()).toHaveAccessibleDescription('This browser can’t keep the screen on.');
    });
  });

  it('switches between the tabs, each at its own address', async () => {
    const { user } = await renderSettings('/settings/local');

    await user.click(screen.getByRole('tab', { name: 'System' }));

    expect(currentLocation()).toHaveTextContent(/^\/settings\/system$/);
    expect(selectedTabs()).toEqual(['System']);
    const panel = screen.getByRole('tabpanel', { name: 'System' });
    expect(
      await within(panel).findByRole('switch', { name: 'Allow new users to register' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Local' }));

    expect(currentLocation()).toHaveTextContent(/^\/settings\/local$/);
    expect(selectedTabs()).toEqual(['Local']);
  });

  it('opens a tab linked to directly', async () => {
    await renderSettings('/settings/system');

    expect(selectedTabs()).toEqual(['System']);
    expect(
      await within(screen.getByRole('tabpanel', { name: 'System' })).findByRole('switch', {
        name: 'Allow new users to register',
      }),
    ).toBeInTheDocument();
  });
});
