import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../../App';
import { mockApi } from '../../test/handlers';
import { renderWithProviders } from '../../test/renderWithProviders';
import { THEME_PREFERENCE_KEY } from '../../theme/themePreference';

const renderSettings = async (route: string) => {
  mockApi.session = true;
  const result = renderWithProviders(<AppRoutes />, { route });
  await screen.findByRole('heading', { name: 'Settings' });
  return result;
};

const location = () => screen.getByTestId('location');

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

  it('switches between the tabs, each at its own address', async () => {
    const { user } = await renderSettings('/settings/local');

    await user.click(screen.getByRole('tab', { name: 'System' }));

    expect(location()).toHaveTextContent(/^\/settings\/system$/);
    expect(selectedTabs()).toEqual(['System']);
    const panel = screen.getByRole('tabpanel', { name: 'System' });
    expect(within(panel).getByText('There are no system settings yet.')).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Theme' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Local' }));

    expect(location()).toHaveTextContent(/^\/settings\/local$/);
    expect(selectedTabs()).toEqual(['Local']);
  });

  it('opens a tab linked to directly', async () => {
    await renderSettings('/settings/system');

    expect(selectedTabs()).toEqual(['System']);
    expect(screen.getByRole('tabpanel', { name: 'System' })).toHaveTextContent(
      'There are no system settings yet.',
    );
  });
});
