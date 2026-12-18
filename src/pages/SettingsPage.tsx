import { useId, type FC } from 'react';
import { Link as RouterLink, Outlet, useLocation } from 'react-router';
import { Box, Container, Paper, Tab, Tabs, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { LabelKey } from '../i18n/i18n';

const tabs: { path: string; labelKey: LabelKey }[] = [
  { path: '/settings/profile', labelKey: 'settings.tabs.profile' },
  { path: '/settings/local', labelKey: 'settings.tabs.local' },
  { path: '/settings/system', labelKey: 'settings.tabs.system' },
  { path: '/settings/categories', labelKey: 'settings.tabs.categories' },
  { path: '/settings/products', labelKey: 'settings.tabs.products' },
];

/**
 * The settings, one tab per sub-page: Profile (the user's account, where signing in lands), Local
 * (this device's settings), System, and the shopping catalog's Categories and Products. Each tab
 * is its own route, rendered in the panel below the tabs, so a tab can be linked to and reloaded.
 * On narrow screens the tabs scroll.
 */
const SettingsPage: FC = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const idPrefix = useId();
  const active = tabs.find(({ path }) => pathname === path);
  const tabId = (path: string) => `${idPrefix}-tab${path.replaceAll('/', '-')}`;
  const panelId = `${idPrefix}-panel`;

  return (
    <Container maxWidth='sm' sx={{ py: 4 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant='h5' component='h1' sx={{ mb: 2 }}>
          {t('settings.title')}
        </Typography>
        {/* MUI logs an error for a value no tab has, which fails the E2E tests, so no match
            (/settings before its index route redirects) selects no tab instead. */}
        <Tabs
          value={active?.path ?? false}
          variant='scrollable'
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          {tabs.map(({ path, labelKey }) => (
            <Tab
              key={path}
              component={RouterLink}
              to={path}
              value={path}
              label={t(labelKey)}
              id={tabId(path)}
              aria-controls={panelId}
            />
          ))}
        </Tabs>
        <Box
          role='tabpanel'
          id={panelId}
          aria-labelledby={active && tabId(active.path)}
          sx={{ pt: 3 }}
        >
          <Outlet />
        </Box>
      </Paper>
    </Container>
  );
};

export default SettingsPage;
