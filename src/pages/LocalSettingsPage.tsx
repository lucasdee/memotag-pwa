import type { FC } from 'react';
import { Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import TextFormatIcon from '@mui/icons-material/TextFormat';
import CodeIcon from '@mui/icons-material/Code';
import ThemeSwitch from '../components/ThemeSwitch';
import LanguageSwitch from '../components/LanguageSwitch';
import { useLanguagePreference } from '../i18n/useLanguagePreference';
import OptionSwitch, { type KeyedSwitchOption } from '../components/OptionSwitch';
import { useThemePreference } from '../theme/useThemePreference';
import { useEditorMode, type EditorMode } from '../components/markdown/useEditorMode';
import {
  KEEP_SCREEN_ON_KEY,
  SHOW_BATTERY_KEY,
  SHOW_CLOCK_KEY,
  useStoredFlag,
} from '../hooks/useStoredFlag';
import { batterySupported } from '../hooks/useBatteryLevel';
import { wakeLockSupported } from '../hooks/useWakeLock';
import SwitchSetting from '../components/SwitchSetting';
import { formatDate } from '../utils/format';

const editorModes: KeyedSwitchOption<EditorMode>[] = [
  {
    value: 'formatted',
    labelKey: 'editor.modes.formatted',
    icon: <TextFormatIcon fontSize='small' />,
  },
  { value: 'markdown', labelKey: 'editor.modes.markdown', icon: <CodeIcon fontSize='small' /> },
];

/**
 * The Settings page's Local tab: settings kept in this browser, the language, theme, editor
 * mode, what the top bar shows besides the navigation, and whether the screen stays on. Below
 * them, the version this tab runs, which changes once a new one is installed and reloaded.
 */
const LocalSettingsPage: FC = () => {
  const theme = useThemePreference();
  const language = useLanguagePreference();
  const { t } = useTranslation();
  // The mode memo editors open in, which switching modes in an editor also changes.
  const [editorMode, setEditorMode] = useEditorMode();
  const [showClock, setShowClock] = useStoredFlag(SHOW_CLOCK_KEY);
  const [showBattery, setShowBattery] = useStoredFlag(SHOW_BATTERY_KEY);
  const [keepScreenOn, setKeepScreenOn] = useStoredFlag(KEEP_SCREEN_ON_KEY);
  const canShowBattery = batterySupported();
  const canKeepScreenOn = wakeLockSupported();

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {t('localSettings.intro')}
      </Typography>
      <LanguageSwitch
        label={t('localSettings.language')}
        help={t('localSettings.languageHelp')}
        value={language.preference}
        onChange={language.setPreference}
      />
      <ThemeSwitch
        label={t('localSettings.theme')}
        value={theme.preference}
        onChange={theme.setPreference}
      />
      <OptionSwitch
        label={t('editor.mode')}
        help={t('localSettings.editorModeHelp')}
        options={editorModes.map(({ labelKey, ...mode }) => ({ ...mode, label: t(labelKey) }))}
        value={editorMode}
        onChange={setEditorMode}
      />
      <SwitchSetting
        label={t('localSettings.showClock')}
        help={t('localSettings.showClockHelp')}
        checked={showClock}
        onChange={setShowClock}
      />
      {/* Disabled rather than hidden where the browser can't read the battery, to say why. */}
      <SwitchSetting
        label={t('localSettings.showBattery')}
        help={t(
          canShowBattery ? 'localSettings.showBatteryHelp' : 'localSettings.batteryUnsupported',
        )}
        checked={showBattery}
        onChange={setShowBattery}
        disabled={!canShowBattery}
      />
      <SwitchSetting
        label={t('localSettings.keepScreenOn')}
        help={t(
          canKeepScreenOn ? 'localSettings.keepScreenOnHelp' : 'localSettings.wakeLockUnsupported',
        )}
        checked={keepScreenOn}
        onChange={setKeepScreenOn}
        disabled={!canKeepScreenOn}
      />
      {__APP_BUILD__ && (
        <Typography variant='caption' color='text.secondary'>
          {t('localSettings.version', {
            commit: __APP_BUILD__.commit,
            date: formatDate(__APP_BUILD__.date),
          })}
        </Typography>
      )}
    </Stack>
  );
};

export default LocalSettingsPage;
