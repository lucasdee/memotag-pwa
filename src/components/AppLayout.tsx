import { useCallback, useId, useRef, useState, type FC } from 'react';
import { Link as RouterLink, NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Toolbar,
  useMediaQuery,
  type Theme,
} from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';
import HomeIcon from '@mui/icons-material/Home';
import StickyNote2Icon from '@mui/icons-material/StickyNote2';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import ConfirmDialog, { Confirmation } from './ConfirmDialog';
import UnsavedChangesDialog from './UnsavedChangesDialog';
import TopBarStatus from './TopBarStatus';
import { useAuth } from '../auth/useAuth';
import { UnsavedChangesContext } from '../hooks/unsavedChangesContext';
import { KEEP_SCREEN_ON_KEY, useStoredFlag } from '../hooks/useStoredFlag';
import { useWakeLock } from '../hooks/useWakeLock';
import type { LabelKey } from '../i18n/i18n';

// Icons as components, so the bar and the menu can each give them their own size.
const navLinks: { to: string; labelKey: LabelKey; Icon: SvgIconComponent }[] = [
  { to: '/home', labelKey: 'nav.home', Icon: HomeIcon },
  { to: '/memos', labelKey: 'nav.memos', Icon: StickyNote2Icon },
  { to: '/shopping-lists', labelKey: 'nav.shoppingLists', Icon: ShoppingCartIcon },
  { to: '/settings', labelKey: 'nav.settings', Icon: SettingsIcon },
];

/**
 * The signed-in part of the app: a top bar with the logo, which links to the Welcome page,
 * navigation, logout and, when turned on, the date, time and battery (TopBarStatus) at its right
 * end, then the page. On phones and tablets held upright (below 900 px) the navigation and Log
 * out are in a menu, as the links don't fit next to the logo, and the date, time and battery stay
 * left of its button. Log out asks first: whether to log out, or on a page with unsaved changes
 * whether to discard them and log out. After logging out, RequireAuth takes the user to the home
 * screen. When turned on in Settings > Local, it keeps the screen on while a signed-in page is
 * visible.
 */
const AppLayout: FC = () => {
  const { logout } = useAuth();
  const { t } = useTranslation();
  const [keepScreenOn] = useStoredFlag(KEEP_SCREEN_ON_KEY);
  useWakeLock(keepScreenOn);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirming, setConfirming] = useState<'logout' | 'unsavedChanges' | null>(null);
  // noSsr reads the screen width on the first render, so phones never paint the wide bar.
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'), { noSsr: true });
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const closeMenu = () => setMenuAnchor(null);
  // Read only when Log out is clicked, so a ref: reporting doesn't re-render the layout.
  const hasUnsavedChanges = useRef(false);
  const reportDirty = useCallback((dirty: boolean) => {
    hasUnsavedChanges.current = dirty;
  }, []);

  const logOut = async () => {
    setConfirming(null);
    setLoggingOut(true);
    await logout();
  };

  const handleLogout = () => setConfirming(hasUnsavedChanges.current ? 'unsavedChanges' : 'logout');
  const cancelLogout = () => setConfirming(null);

  return (
    <>
      <AppBar position='sticky'>
        <Toolbar sx={{ gap: 1 }}>
          <Box sx={{ flexGrow: 1, display: 'flex' }}>
            {/* The height and the wordmark's shape (2807 × 512) reserve its space, so the bar
                doesn't shift as it loads. */}
            <Box component={RouterLink} to='/home' sx={{ display: 'flex' }}>
              <Box
                component='img'
                src='/logo.svg'
                alt={t('common.appName')}
                sx={{ height: 28, aspectRatio: '2807 / 512' }}
              />
            </Box>
          </Box>
          {isPhone && <TopBarStatus />}
          {isPhone ? (
            <Box component='nav'>
              <IconButton
                color='inherit'
                edge='end'
                aria-label={t('nav.menu')}
                aria-haspopup='true'
                aria-controls={menuAnchor ? menuId : undefined}
                aria-expanded={menuAnchor ? 'true' : undefined}
                onClick={(event) => setMenuAnchor(event.currentTarget)}
                loading={loggingOut}
              >
                <MenuIcon />
              </IconButton>
              {/* Closed when the screen widens (a phone turned sideways): the button it is
                  anchored to goes away then. */}
              <Menu
                id={menuId}
                anchorEl={menuAnchor}
                open={isPhone && menuAnchor !== null}
                onClose={closeMenu}
              >
                {navLinks.map(({ to, labelKey, Icon }) => (
                  <MenuItem
                    key={to}
                    component={NavLink}
                    to={to}
                    onClick={closeMenu}
                    sx={{ '&.active': { bgcolor: 'action.selected' } }}
                  >
                    <ListItemIcon>
                      <Icon fontSize='small' />
                    </ListItemIcon>
                    {t(labelKey)}
                  </MenuItem>
                ))}
                <Divider />
                <MenuItem
                  onClick={() => {
                    closeMenu();
                    handleLogout();
                  }}
                >
                  <ListItemIcon>
                    <LogoutIcon fontSize='small' />
                  </ListItemIcon>
                  {t('common.logOut')}
                </MenuItem>
              </Menu>
            </Box>
          ) : (
            <>
              <Box component='nav' sx={{ display: 'flex', gap: 1 }}>
                {navLinks.map(({ to, labelKey, Icon }) => (
                  <Button
                    key={to}
                    component={NavLink}
                    to={to}
                    color='inherit'
                    startIcon={<Icon />}
                    sx={{ '&.active': { textDecoration: 'underline', textUnderlineOffset: 6 } }}
                  >
                    {t(labelKey)}
                  </Button>
                ))}
              </Box>
              <Button
                color='inherit'
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                loading={loggingOut}
              >
                {t('common.logOut')}
              </Button>
              <TopBarStatus />
            </>
          )}
        </Toolbar>
      </AppBar>
      <Box component='main'>
        <UnsavedChangesContext.Provider value={reportDirty}>
          <Outlet />
        </UnsavedChangesContext.Provider>
      </Box>
      <ConfirmDialog open={confirming === 'logout'} onClose={cancelLogout}>
        <Confirmation
          title={t('logOutDialog.title')}
          text={t('logOutDialog.text')}
          confirmLabel={t('common.logOut')}
          onConfirm={logOut}
          onCancel={cancelLogout}
        />
      </ConfirmDialog>
      <UnsavedChangesDialog
        open={confirming === 'unsavedChanges'}
        onKeepEditing={cancelLogout}
        onDiscard={logOut}
        discardLabel={t('unsavedChanges.discardAndLogOut')}
      />
    </>
  );
};

export default AppLayout;
