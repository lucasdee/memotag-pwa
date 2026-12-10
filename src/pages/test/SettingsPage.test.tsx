import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { THEME_PREFERENCE_KEY } from '../../theme/themePreference';
import { EDITOR_MODE_KEY } from '../../components/markdown/useEditorMode';

const renderSettings = async (route: string) => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

const location = () => screen.getByTestId('location');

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

describe('SettingsPage', () => {
  it('opens on the Local tab', async () => {
    await renderSettings('/settings');

    const panel = await screen.findByRole('tabpanel', { name: 'Local' });
    expect(location()).toHaveTextContent(/^\/settings\/local$/);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Local', 'System']);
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

  it('shows the editor mode last chosen in an editor', async () => {
    localStorage.setItem(EDITOR_MODE_KEY, 'markdown');
    await renderSettings('/settings/local');

    expect(pressedIn(screen.getByRole('group', { name: 'Editor mode' }))).toEqual(['Markdown']);
  });

  it('switches between the tabs, each at its own address', async () => {
    const { user } = await renderSettings('/settings/local');

    await user.click(screen.getByRole('tab', { name: 'System' }));

    expect(location()).toHaveTextContent(/^\/settings\/system$/);
    expect(selectedTabs()).toEqual(['System']);
    const panel = screen.getByRole('tabpanel', { name: 'System' });
    expect(
      await within(panel).findByRole('switch', { name: 'Allow new users to register' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Local' }));

    expect(location()).toHaveTextContent(/^\/settings\/local$/);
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
