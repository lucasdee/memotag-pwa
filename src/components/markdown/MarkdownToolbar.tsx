import type { FC, ReactElement } from 'react';
import { IconButton, Stack, Tooltip } from '@mui/material';
import CodeIcon from '@mui/icons-material/Code';
import DataObjectIcon from '@mui/icons-material/DataObject';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import RedoIcon from '@mui/icons-material/Redo';
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS';
import TitleIcon from '@mui/icons-material/Title';
import UndoIcon from '@mui/icons-material/Undo';
import { editorViewCtx, type Editor } from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/kit/ctx';
import { redoCommand, undoCommand } from '@milkdown/kit/plugin/history';
import {
  createCodeBlockCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleStrongCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/kit/preset/commonmark';
import { toggleStrikethroughCommand } from '@milkdown/kit/preset/gfm';
import { callCommand, type $Command } from '@milkdown/kit/utils';

type Action = { label: string; shortcut?: string; icon: ReactElement; run: (ctx: Ctx) => boolean };

/** Calls a Milkdown command. Its key is only set once an editor uses it, so read it late. */
const command =
  <T,>(cmd: $Command<T>, payload?: T) =>
  (ctx: Ctx) =>
    callCommand(cmd.key, payload)(ctx);

const ACTIONS: Action[] = [
  {
    label: 'Bold',
    shortcut: 'Ctrl+B',
    icon: <FormatBoldIcon />,
    run: command(toggleStrongCommand),
  },
  {
    label: 'Italic',
    shortcut: 'Ctrl+I',
    icon: <FormatItalicIcon />,
    run: command(toggleEmphasisCommand),
  },
  {
    label: 'Strikethrough',
    shortcut: 'Ctrl+Alt+X',
    icon: <StrikethroughSIcon />,
    run: command(toggleStrikethroughCommand),
  },
  {
    label: 'Inline code',
    shortcut: 'Ctrl+E',
    icon: <CodeIcon />,
    run: command(toggleInlineCodeCommand),
  },
  { label: 'Heading', icon: <TitleIcon />, run: command(wrapInHeadingCommand, 2) },
  {
    label: 'Bulleted list',
    icon: <FormatListBulletedIcon />,
    run: command(wrapInBulletListCommand),
  },
  {
    label: 'Numbered list',
    icon: <FormatListNumberedIcon />,
    run: command(wrapInOrderedListCommand),
  },
  { label: 'Quote', icon: <FormatQuoteIcon />, run: command(wrapInBlockquoteCommand) },
  { label: 'Code block', icon: <DataObjectIcon />, run: command(createCodeBlockCommand) },
  { label: 'Undo', shortcut: 'Ctrl+Z', icon: <UndoIcon />, run: command(undoCommand) },
  { label: 'Redo', shortcut: 'Ctrl+Y', icon: <RedoIcon />, run: command(redoCommand) },
];

/** Formatting buttons for a Milkdown editor; they do nothing until it is ready. */
const MarkdownToolbar: FC<{ editor: Editor | undefined }> = ({ editor }) => {
  const run = (action: Action) => {
    if (!editor) return;
    editor.action(action.run);
    editor.action((ctx) => ctx.get(editorViewCtx).focus());
  };

  return (
    <Stack
      role='toolbar'
      aria-label='Formatting'
      direction='row'
      sx={{ flexWrap: 'wrap', px: 0.5, py: 0.25 }}
    >
      {ACTIONS.map((action) => (
        <Tooltip
          key={action.label}
          title={action.shortcut ? `${action.label} (${action.shortcut})` : action.label}
        >
          <IconButton
            // The toolbar sits in the memo form; a submit button would save it.
            type='button'
            size='small'
            aria-label={action.label}
            // Keep the editor's selection, so the button formats what is selected.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(action)}
          >
            {action.icon}
          </IconButton>
        </Tooltip>
      ))}
    </Stack>
  );
};

export default MarkdownToolbar;
