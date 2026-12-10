import { useCallback, useId, useRef, useState, type FC } from 'react';
import { NavLink, Outlet } from 'react-router';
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
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import StickyNote2Icon from '@mui/icons-material/StickyNote2';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import UnsavedChangesDialog from './UnsavedChangesDialog';
import { useAuth } from '../auth/useAuth';
import { UnsavedChangesContext } from '../hooks/unsavedChangesContext';

// Icons as components, so the bar and the menu can each give them their own size.
const navLinks: { to: string; label: string; Icon: SvgIconComponent }[] = [
  { to: '/profile', label: 'Profile', Icon: AccountCircleIcon },
  { to: '/memos', label: 'Memos', Icon: StickyNote2Icon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

/**
 * The signed-in part of the app: a top bar with the logo, navigation and logout, then the
 * page. On phones the navigation and Log out are in a menu, as they don't fit next to the logo.
 * After logging out, RequireAuth takes the user to the home screen. Logging out from a
 * page with unsaved changes asks first.
 */
const AppLayout: FC = () => {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  // noSsr reads the screen width on the first render, so phones never paint the wide bar.
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'), { noSsr: true });
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const closeMenu = () => setMenuAnchor(null);
  // Read only when Log out is clicked, so a ref: reporting doesn't re-render the layout.
  const hasUnsavedChanges = useRef(false);
  const reportDirty = useCallback((dirty: boolean) => {
    hasUnsavedChanges.current = dirty;
  }, []);

  const logOut = async () => {
    setConfirmingLogout(false);
    setLoggingOut(true);
    await logout();
  };

  const handleLogout = () => {
    if (hasUnsavedChanges.current) setConfirmingLogout(true);
    else void logOut();
  };

  return (
    <>
      <AppBar position='sticky'>
        <Toolbar sx={{ gap: 1 }}>
          <Box sx={{ flexGrow: 1, display: 'flex' }}>
            {/* The wordmark is 2300 × 512; both sizes are set so the bar doesn't shift as
                it loads. */}
            <Box component='img' src='/logo.svg' alt='Memotag' sx={{ height: 28, width: 126 }} />
          </Box>
          {isPhone ? (
            <Box component='nav'>
              <IconButton
                color='inherit'
                edge='end'
                aria-label='Menu'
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
                {navLinks.map(({ to, label, Icon }) => (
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
                    {label}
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
                  Log out
                </MenuItem>
              </Menu>
            </Box>
          ) : (
            <>
              <Box component='nav' sx={{ display: 'flex', gap: 1 }}>
                {navLinks.map(({ to, label, Icon }) => (
                  <Button
                    key={to}
                    component={NavLink}
                    to={to}
                    color='inherit'
                    startIcon={<Icon />}
                    sx={{ '&.active': { textDecoration: 'underline', textUnderlineOffset: 6 } }}
                  >
                    {label}
                  </Button>
                ))}
              </Box>
              <Button
                color='inherit'
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                loading={loggingOut}
              >
                Log out
              </Button>
            </>
          )}
        </Toolbar>
      </AppBar>
      <Box component='main'>
        <UnsavedChangesContext.Provider value={reportDirty}>
          <Outlet />
        </UnsavedChangesContext.Provider>
      </Box>
      <UnsavedChangesDialog
        open={confirmingLogout}
        onKeepEditing={() => setConfirmingLogout(false)}
        onDiscard={logOut}
        discardLabel='Discard and log out'
      />
    </>
  );
};

export default AppLayout;
