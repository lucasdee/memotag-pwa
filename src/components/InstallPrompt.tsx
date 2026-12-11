import { useEffect, useState, type FC } from 'react';
import { Fab } from '@mui/material';
import InstallDesktopIcon from '@mui/icons-material/InstallDesktop';
import { useTranslation } from 'react-i18next';

/** The event Chromium-based browsers fire once the app can be installed (not in the DOM types). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

/**
 * A button that installs the app, shown once the browser offers to. Browsers that never fire
 * `beforeinstallprompt` (Firefox, Safari) never show it; there the browser's menu installs.
 */
const InstallPrompt: FC = () => {
  const { t } = useTranslation();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const offer = (event: Event) => {
      // Keeps the browser's own install banner away: the button offers the same prompt.
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', offer);
    return () => window.removeEventListener('beforeinstallprompt', offer);
  }, []);

  if (!installEvent) return null;

  const install = () => {
    // An event's prompt can be shown only once, whatever the user then chooses.
    setInstallEvent(null);
    void installEvent.prompt();
  };

  return (
    <Fab
      variant='extended'
      color='primary'
      onClick={install}
      sx={{ position: 'fixed', right: 16, bottom: 16, gap: 1 }}
    >
      <InstallDesktopIcon />
      {t('app.install')}
    </Fab>
  );
};

export default InstallPrompt;
