import { useId, type FC } from 'react';
import { Link as RouterLink, Outlet, useLocation } from 'react-router';
import { Box, Container, Paper, Tab, Tabs, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { LabelKey } from '../i18n/i18n';

const tabs: { path: string; key: string; labelKey: LabelKey }[] = [
  { path: '/settings/local', key: 'local', labelKey: 'settings.tabs.local' },
  { path: '/settings/system', key: 'system', labelKey: 'settings.tabs.system' },
];

/**
 * The settings, one tab per sub-page: Local (this device's settings) and System. Each tab is
 * its own route, rendered in the panel below the tabs, so a tab can be linked to and reloaded.
 */
const SettingsPage: FC = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const idPrefix = useId();
  const active = tabs.find(({ path }) => pathname === path);
  const tabId = (key: string) => `${idPrefix}-tab-${key}`;
  const panelId = `${idPrefix}-panel`;

  return (
    <Container maxWidth='sm' sx={{ py: 4 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant='h5' component='h1' sx={{ mb: 2 }}>
          {t('settings.title')}
        </Typography>
        {/* MUI logs an error for a value no tab has, which fails the E2E tests, so no match
            (/settings before its index route redirects) selects no tab instead. */}
        <Tabs value={active?.path ?? false} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          {tabs.map(({ path, key, labelKey }) => (
            <Tab
              key={key}
              component={RouterLink}
              to={path}
              value={path}
              label={t(labelKey)}
              id={tabId(key)}
              aria-controls={panelId}
            />
          ))}
        </Tabs>
        <Box
          role='tabpanel'
          id={panelId}
          aria-labelledby={active && tabId(active.key)}
          sx={{ pt: 3 }}
        >
          <Outlet />
        </Box>
      </Paper>
    </Container>
  );
};

export default SettingsPage;
