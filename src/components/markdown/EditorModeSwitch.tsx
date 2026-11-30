import type { FC } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { EditorMode } from './useEditorMode';

type Props = { mode: EditorMode; onChange: (mode: EditorMode) => void };

/** Switches the markdown editor between formatted text and markdown source. */
const EditorModeSwitch: FC<Props> = ({ mode, onChange }) => (
  <ToggleButtonGroup
    exclusive
    size='small'
    aria-label='Editor mode'
    value={mode}
    // Clicking the current mode again gives null: keep it.
    onChange={(_, next: EditorMode | null) => next && onChange(next)}
    sx={{ my: 0.25, '& .MuiToggleButton-root': { py: 0.25, textTransform: 'none' } }}
  >
    <ToggleButton value='formatted'>Formatted</ToggleButton>
    <ToggleButton value='markdown'>Markdown</ToggleButton>
  </ToggleButtonGroup>
);

export default EditorModeSwitch;
