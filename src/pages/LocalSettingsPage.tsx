import { useId, type FC } from 'react';
import { Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import TextFormatIcon from '@mui/icons-material/TextFormat';
import CodeIcon from '@mui/icons-material/Code';
import ThemeSwitch from '../components/ThemeSwitch';
import LanguageSwitch from '../components/LanguageSwitch';
import { useLanguagePreference } from '../i18n/useLanguagePreference';
import OptionSwitch, { type SwitchOption } from '../components/OptionSwitch';
import { useThemePreference } from '../theme/useThemePreference';
import { useEditorMode, type EditorMode } from '../components/markdown/useEditorMode';
import type { LabelKey } from '../i18n/i18n';

const editorModes: (Omit<SwitchOption<EditorMode>, 'label'> & { labelKey: LabelKey })[] = [
  {
    value: 'formatted',
    labelKey: 'editor.modes.formatted',
    icon: <TextFormatIcon fontSize='small' />,
  },
  { value: 'markdown', labelKey: 'editor.modes.markdown', icon: <CodeIcon fontSize='small' /> },
];

/** The Settings page's Local tab: settings kept in this browser, the language, theme and editor mode. */
const LocalSettingsPage: FC = () => {
  const { preference, setPreference } = useThemePreference();
  const language = useLanguagePreference();
  const { t } = useTranslation();
  // The mode memo editors open in, which switching modes in an editor also changes.
  const [editorMode, setEditorMode] = useEditorMode();
  const languageLabelId = useId();
  const languageHelpId = useId();
  const themeLabelId = useId();
  const editorModeLabelId = useId();
  const editorModeHelpId = useId();

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {t('localSettings.intro')}
      </Typography>
      <Stack spacing={1}>
        <Typography id={languageLabelId} variant='body2' color='text.secondary'>
          {t('localSettings.language')}
        </Typography>
        <LanguageSwitch
          value={language.preference}
          onChange={language.setPreference}
          labelledBy={languageLabelId}
          describedBy={languageHelpId}
        />
        <Typography id={languageHelpId} variant='caption' color='text.secondary'>
          {t('localSettings.languageHelp')}
        </Typography>
      </Stack>
      <Stack spacing={1}>
        <Typography id={themeLabelId} variant='body2' color='text.secondary'>
          {t('localSettings.theme')}
        </Typography>
        <ThemeSwitch value={preference} onChange={setPreference} labelledBy={themeLabelId} />
      </Stack>
      <Stack spacing={1}>
        <Typography id={editorModeLabelId} variant='body2' color='text.secondary'>
          {t('editor.mode')}
        </Typography>
        <OptionSwitch
          options={editorModes.map(({ labelKey, ...mode }) => ({ ...mode, label: t(labelKey) }))}
          value={editorMode}
          onChange={setEditorMode}
          labelledBy={editorModeLabelId}
          describedBy={editorModeHelpId}
        />
        <Typography id={editorModeHelpId} variant='caption' color='text.secondary'>
          {t('localSettings.editorModeHelp')}
        </Typography>
      </Stack>
    </Stack>
  );
};

export default LocalSettingsPage;
