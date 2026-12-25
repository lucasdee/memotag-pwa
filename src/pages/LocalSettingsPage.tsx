import { useId, type FC } from 'react';
import { Button, MenuItem, Slider, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import TextFormatIcon from '@mui/icons-material/TextFormat';
import CodeIcon from '@mui/icons-material/Code';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import ThemeSwitch from '../components/ThemeSwitch';
import LanguageSwitch from '../components/LanguageSwitch';
import { useLanguagePreference } from '../i18n/useLanguagePreference';
import OptionSwitch, { type KeyedSwitchOption } from '../components/OptionSwitch';
import { useThemePreference } from '../theme/useThemePreference';
import { useEditorMode, type EditorMode } from '../components/markdown/useEditorMode';
import {
  KEEP_SCREEN_ON_KEY,
  SCREEN_SAVER_BOUNCE_KEY,
  SCREEN_SAVER_EXACT_KEY,
  SCREEN_SAVER_KEY,
  SCREEN_SAVER_SHOW_BEST_KEY,
  SCREEN_SAVER_SPEAK_KEY,
  SHOW_BATTERY_KEY,
  SHOW_CLOCK_KEY,
  useStoredFlag,
} from '../hooks/useStoredFlag';
import { batterySupported } from '../hooks/useBatteryLevel';
import { wakeLockSupported } from '../hooks/useWakeLock';
import {
  previewScreenSaver,
  speechSupported,
  useScreenSaverBrightness,
  useScreenSaverDelay,
} from '../hooks/useScreenSaver';
import SwitchSetting from '../components/SwitchSetting';
import { formatDate, formatMinutes } from '../utils/format';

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
 * mode, what the top bar shows besides the navigation, whether the screen stays on, and the
 * screen saver. Below them, the version this tab runs, which changes once a new one is installed
 * and reloaded.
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
  const [screenSaver, setScreenSaver] = useStoredFlag(SCREEN_SAVER_KEY);
  const { delay, setDelay, delays } = useScreenSaverDelay();
  // Not greyed out with the screen saver, as they change what Preview shows.
  const [brightness, setBrightness] = useScreenSaverBrightness();
  const brightnessId = useId();
  const brightnessLabel = (percent: number) =>
    t('localSettings.screenSaverBrightnessValue', { value: percent / 100 });
  const [bounce, setBounce] = useStoredFlag(SCREEN_SAVER_BOUNCE_KEY);
  const [showBest, setShowBest] = useStoredFlag(SCREEN_SAVER_SHOW_BEST_KEY, true);
  const [exactCorners, setExactCorners] = useStoredFlag(SCREEN_SAVER_EXACT_KEY);
  const [speak, setSpeak] = useStoredFlag(SCREEN_SAVER_SPEAK_KEY);
  const canShowBattery = batterySupported();
  const canSpeak = speechSupported();
  const canKeepScreenOn = wakeLockSupported();
  // Without Keep the screen on, the device turns the screen off by itself. The switch shows off
  // then, and gets its stored state back with it.
  const canUseScreenSaver = canKeepScreenOn && keepScreenOn;
  const screenSaverOn = canUseScreenSaver && screenSaver;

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
      <Stack spacing={2}>
        <SwitchSetting
          label={t('localSettings.screenSaver')}
          help={
            canUseScreenSaver
              ? t('localSettings.screenSaverHelp')
              : canKeepScreenOn
                ? t('localSettings.screenSaverNeedsScreenOn')
                : t('localSettings.wakeLockUnsupported')
          }
          checked={screenSaverOn}
          onChange={setScreenSaver}
          disabled={!canUseScreenSaver}
        />
        <Stack spacing={0.5} sx={{ maxWidth: 360 }}>
          <Typography id={brightnessId}>{t('localSettings.screenSaverBrightness')}</Typography>
          <Slider
            min={10}
            max={100}
            step={10}
            value={brightness}
            onChange={(_event, value) => setBrightness(value)}
            valueLabelDisplay='auto'
            valueLabelFormat={brightnessLabel}
            getAriaValueText={brightnessLabel}
            aria-labelledby={brightnessId}
            slotProps={{ input: { 'aria-describedby': `${brightnessId}-help` } }}
          />
          <Typography id={`${brightnessId}-help`} variant='caption' color='text.secondary'>
            {t('localSettings.screenSaverBrightnessHelp')}
          </Typography>
        </Stack>
        <SwitchSetting
          label={t('localSettings.screenSaverBounce')}
          help={t('localSettings.screenSaverBounceHelp')}
          checked={bounce}
          onChange={setBounce}
        />
        {bounce && (
          <Stack spacing={2} sx={{ pl: 4 }}>
            <SwitchSetting
              label={t('localSettings.screenSaverShowBest')}
              help={t('localSettings.screenSaverShowBestHelp')}
              checked={showBest}
              onChange={setShowBest}
            />
            <SwitchSetting
              label={t('localSettings.screenSaverExactCorners')}
              help={t('localSettings.screenSaverExactCornersHelp')}
              checked={exactCorners}
              onChange={setExactCorners}
            />
            <SwitchSetting
              label={t('localSettings.screenSaverSpeak')}
              help={t(
                canSpeak ? 'localSettings.screenSaverSpeakHelp' : 'localSettings.speechUnsupported',
              )}
              checked={speak}
              onChange={setSpeak}
              disabled={!canSpeak}
            />
          </Stack>
        )}
        {/* On phones the button doesn't fit beside the list, and goes below it. */}
        <Stack direction='row' useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
          <TextField
            select
            size='small'
            label={t('localSettings.screenSaverDelay')}
            value={delay}
            onChange={(event) => setDelay(event.target.value as typeof delay)}
            disabled={!screenSaverOn}
            sx={{ minWidth: 180 }}
          >
            {delays.map((minutes) => (
              <MenuItem key={minutes} value={minutes}>
                {formatMinutes(Number(minutes))}
              </MenuItem>
            ))}
          </TextField>
          <Button variant='outlined' startIcon={<PlayArrowIcon />} onClick={previewScreenSaver}>
            {t('localSettings.screenSaverPreview')}
          </Button>
        </Stack>
      </Stack>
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
