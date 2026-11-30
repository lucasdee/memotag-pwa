import type { FC, ReactElement } from 'react';
import { IconButton, Tooltip } from '@mui/material';

type ToolbarButtonProps = {
  label: string;
  /** Shown in the tooltip after the label, like "Bold (Ctrl+B)". */
  shortcut?: string;
  icon: ReactElement;
  onClick: () => void;
};

/** An icon button for an editor's toolbar, which leaves the editor's selection alone. */
export const ToolbarButton: FC<ToolbarButtonProps> = ({ label, shortcut, icon, onClick }) => (
  <Tooltip title={shortcut ? `${label} (${shortcut})` : label}>
    <IconButton
      // The toolbar sits in the memo form; a submit button would save it.
      type='button'
      size='small'
      aria-label={label}
      // Keep the editor's selection, so the button acts on what is selected.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {icon}
    </IconButton>
  </Tooltip>
);
