import { useCallback, useRef, useState, type FC } from 'react';
import { NavLink, Outlet } from 'react-router';
import { AppBar, Box, Button, Toolbar, Typography } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import UnsavedChangesDialog from './UnsavedChangesDialog';
import { useAuth } from '../auth/useAuth';
import { UnsavedChangesContext } from '../hooks/unsavedChangesContext';

const navLinks = [
  { to: '/profile', label: 'Profile' },
  { to: '/memos', label: 'Memos' },
];

/**
 * The signed-in part of the app: a top bar with navigation and logout, then the page.
 * After logging out, RequireAuth takes the user to the home screen. Logging out from a
 * page with unsaved changes asks first.
 */
const AppLayout: FC = () => {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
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
          <Typography variant='h6' component='span' sx={{ flexGrow: 1 }}>
            insane-react-pwa
          </Typography>
          <Box component='nav' sx={{ display: 'flex', gap: 1 }}>
            {navLinks.map(({ to, label }) => (
              <Button
                key={to}
                component={NavLink}
                to={to}
                color='inherit'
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
