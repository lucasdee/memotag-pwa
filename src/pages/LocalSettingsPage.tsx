import { useId, type FC } from 'react';
import { Stack, Typography } from '@mui/material';
import TextFormatIcon from '@mui/icons-material/TextFormat';
import CodeIcon from '@mui/icons-material/Code';
import ThemeSwitch from '../components/ThemeSwitch';
import OptionSwitch, { type SwitchOption } from '../components/OptionSwitch';
import { useThemePreference } from '../theme/useThemePreference';
import { useEditorMode, type EditorMode } from '../components/markdown/useEditorMode';

const editorModes: SwitchOption<EditorMode>[] = [
  { value: 'formatted', label: 'Formatted', icon: <TextFormatIcon fontSize='small' /> },
  { value: 'markdown', label: 'Markdown', icon: <CodeIcon fontSize='small' /> },
];

/** The Settings page's Local tab: settings kept in this browser, the theme and editor mode. */
const LocalSettingsPage: FC = () => {
  const { preference, setPreference } = useThemePreference();
  // The mode memo editors open in, which switching modes in an editor also changes.
  const [editorMode, setEditorMode] = useEditorMode();
  const themeLabelId = useId();
  const editorModeLabelId = useId();
  const editorModeHelpId = useId();

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        These settings apply to this device only.
      </Typography>
      <Stack spacing={1}>
        <Typography id={themeLabelId} variant='body2' color='text.secondary'>
          Theme
        </Typography>
        <ThemeSwitch value={preference} onChange={setPreference} labelledBy={themeLabelId} />
      </Stack>
      <Stack spacing={1}>
        <Typography id={editorModeLabelId} variant='body2' color='text.secondary'>
          Editor mode
        </Typography>
        <OptionSwitch
          options={editorModes}
          value={editorMode}
          onChange={setEditorMode}
          labelledBy={editorModeLabelId}
          describedBy={editorModeHelpId}
        />
        <Typography id={editorModeHelpId} variant='caption' color='text.secondary'>
          Memo content opens in this mode for editing. Switching modes in the editor changes it too.
        </Typography>
      </Stack>
    </Stack>
  );
};

export default LocalSettingsPage;
