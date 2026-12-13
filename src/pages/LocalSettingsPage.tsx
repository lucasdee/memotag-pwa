import { useId, type FC } from 'react';
import { FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import TextFormatIcon from '@mui/icons-material/TextFormat';
import CodeIcon from '@mui/icons-material/Code';
import ThemeSwitch from '../components/ThemeSwitch';
import LanguageSwitch from '../components/LanguageSwitch';
import { useLanguagePreference } from '../i18n/useLanguagePreference';
import OptionSwitch, { type KeyedSwitchOption } from '../components/OptionSwitch';
import { useThemePreference } from '../theme/useThemePreference';
import { useEditorMode, type EditorMode } from '../components/markdown/useEditorMode';
import { SHOW_BATTERY_KEY, SHOW_CLOCK_KEY, useStoredFlag } from '../hooks/useStoredFlag';
import { batterySupported } from '../hooks/useBatteryLevel';

const editorModes: KeyedSwitchOption<EditorMode>[] = [
  {
    value: 'formatted',
    labelKey: 'editor.modes.formatted',
    icon: <TextFormatIcon fontSize='small' />,
  },
  { value: 'markdown', labelKey: 'editor.modes.markdown', icon: <CodeIcon fontSize='small' /> },
];

type FlagSwitchProps = {
  /** The localStorage key of the flag (see useStoredFlag). */
  storageKey: string;
  label: string;
  help: string;
  disabled?: boolean;
};

/** An on/off setting kept on this device: a switch with its label, and help text below. */
const FlagSwitch: FC<FlagSwitchProps> = ({ storageKey, label, help, disabled }) => {
  const [on, setOn] = useStoredFlag(storageKey);
  const helpId = useId();

  return (
    <Stack spacing={0.5}>
      <FormControlLabel
        label={label}
        control={
          <Switch
            checked={on}
            disabled={disabled}
            onChange={(_event, checked) => setOn(checked)}
            slotProps={{ input: { 'aria-describedby': helpId } }}
          />
        }
      />
      <Typography id={helpId} variant='caption' color='text.secondary'>
        {help}
      </Typography>
    </Stack>
  );
};

/**
 * The Settings page's Local tab: settings kept in this browser, the language, theme, editor
 * mode, and what the top bar shows besides the navigation.
 */
const LocalSettingsPage: FC = () => {
  const theme = useThemePreference();
  const language = useLanguagePreference();
  const { t } = useTranslation();
  // The mode memo editors open in, which switching modes in an editor also changes.
  const [editorMode, setEditorMode] = useEditorMode();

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
      <FlagSwitch
        storageKey={SHOW_CLOCK_KEY}
        label={t('localSettings.showClock')}
        help={t('localSettings.showClockHelp')}
      />
      {/* Disabled rather than hidden where the browser can't read the battery, to say why. */}
      <FlagSwitch
        storageKey={SHOW_BATTERY_KEY}
        label={t('localSettings.showBattery')}
        help={t(
          batterySupported() ? 'localSettings.showBatteryHelp' : 'localSettings.batteryUnsupported',
        )}
        disabled={!batterySupported()}
      />
    </Stack>
  );
};

export default LocalSettingsPage;
