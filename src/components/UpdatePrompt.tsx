import { useRef, useState, type FC } from 'react';
import { Alert, Box, Button, Snackbar, useMediaQuery, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';

type Props = {
  /** Whether the notice about a new version that is ready shows. */
  ready: boolean;
  onReadyChange: (ready: boolean) => void;
};

/** How often an open app asks the server for a new version. */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Registers the service worker and tells the user about a new version instead of reloading
 * the app under them: while the new version installs, and then with a choice to reload now or
 * later. Later keeps the running version; the new one takes over once every window of the
 * app is closed. Render it once, for the app's whole life: it registers when it mounts. Whether
 * a new version is ready is the app's state, as the screen saver, which covers this, shows it too.
 */
const UpdatePrompt: FC<Props> = ({ ready, onReadyChange }) => {
  const { t } = useTranslation();
  // Bottom left, away from the offline notice (centre) and the install button (right). Phones
  // stretch every snackbar across the bottom, and on tablets the offline notice is as wide as
  // half the screen: below md, it would cover them, so it goes on top.
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
  // Beside the message, the buttons squeezed it into a narrow column on phones.
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true });
  const anchor = { vertical: isNarrow ? 'top' : 'bottom', horizontal: 'left' } as const;
  const [installing, setInstalling] = useState(false);
  // Whether this tab chose Reload or Later, and whether the new version has taken over the app
  // (from this tab or another one): refs, as the registration's callbacks are created once.
  const requested = useRef(false);
  const postponed = useRef(false);
  const takenOver = useRef(false);

  // Both Workbox and the worker's own statechange report an installed version, 200 ms apart:
  // after Later, neither brings the prompt back before the app is next opened.
  const offer = () => {
    if (postponed.current) return;
    setInstalling(false);
    onReadyChange(true);
  };

  const takeOver = () => {
    takenOver.current = true;
    if (requested.current) {
      window.location.reload();
      return;
    }
    // Another tab chose Reload: this tab runs old code under the new worker, which has dropped
    // the old cached files, so it asks even after Later rather than being reloaded under the user.
    postponed.current = false;
    onReadyChange(true);
  };

  const { updateServiceWorker } = useRegisterSW({
    onNeedRefresh: offer,
    // The plugin's own reload on takeover misses a tab whose first install claimed it, and
    // would reload other tabs under the user: the controllerchange listener below decides.
    onNeedReload: () => {},
    onRegisteredSW: (_url, registration) => {
      if (!registration) return;
      // shortcut: never cleared, as this component lives as long as the app; clear it if it
      // ever unmounts. Browsers check only on load, and the app is often left open for days.
      setInterval(() => {
        if (navigator.onLine) void registration.update().catch(() => {});
      }, UPDATE_CHECK_INTERVAL_MS);

      const sw = navigator.serviceWorker;
      // The first install claiming an uncontrolled page is no update.
      let controlled = sw.controller !== null;
      sw.addEventListener('controllerchange', () => {
        if (controlled) takeOver();
        controlled = true;
      });

      const watch = (worker: ServiceWorker | null) => {
        // Without a controller this is the first install, not an update: nothing to tell.
        if (!worker || !sw.controller || postponed.current) return;
        setInstalling(true);
        worker.addEventListener('statechange', () => {
          // Workbox stops reporting updates after the first one found while the app is open.
          if (worker.state === 'installed') offer();
          if (worker.state === 'redundant') setInstalling(false);
        });
      };
      // The update may have started before the registration resolved.
      watch(registration.installing);
      registration.addEventListener('updatefound', () => watch(registration.installing));
    },
  });

  const later = () => {
    postponed.current = true;
    onReadyChange(false);
  };

  const reload = () => {
    requested.current = true;
    // Once the new version has taken over (a Reload in another tab, or one whose leave prompt
    // was cancelled here), nothing is waiting any more: only the page is left to reload.
    if (takenOver.current) window.location.reload();
    else void updateServiceWorker();
  };

  const buttons = (
    <Box sx={{ display: 'flex', gap: 1, mt: isPhone ? 1 : 0 }}>
      <Button color='inherit' size='small' variant='outlined' onClick={later}>
        {t('app.update.later')}
      </Button>
      <Button color='inherit' size='small' variant='outlined' onClick={reload}>
        {t('app.update.reload')}
      </Button>
    </Box>
  );

  // Two snackbars, so each keeps its own text while it fades out.
  return (
    <>
      <Snackbar open={installing && !ready} anchorOrigin={anchor}>
        <Alert severity='info' variant='filled' sx={{ width: '100%' }}>
          {t('app.update.installing')}
        </Alert>
      </Snackbar>
      <Snackbar open={ready} anchorOrigin={anchor}>
        <Alert
          severity='info'
          variant='filled'
          sx={{ width: '100%' }}
          action={isPhone ? undefined : buttons}
        >
          {t('app.update.ready')}
          {isPhone && buttons}
        </Alert>
      </Snackbar>
    </>
  );
};

export default UpdatePrompt;
