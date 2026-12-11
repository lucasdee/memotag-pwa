import type { FC, ReactElement } from 'react';
import { Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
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
import { ToolbarButton } from './ToolbarButton';
import type { LabelKey } from '../../i18n/i18n';

type Action = {
  labelKey: LabelKey;
  shortcut?: string;
  icon: ReactElement;
  run: (ctx: Ctx) => boolean;
};

/** Calls a Milkdown command. Its key is only set once an editor uses it, so read it late. */
const command =
  <T,>(cmd: $Command<T>, payload?: T) =>
  (ctx: Ctx) =>
    callCommand(cmd.key, payload)(ctx);

const ACTIONS: Action[] = [
  {
    labelKey: 'editor.bold',
    shortcut: 'Ctrl+B',
    icon: <FormatBoldIcon />,
    run: command(toggleStrongCommand),
  },
  {
    labelKey: 'editor.italic',
    shortcut: 'Ctrl+I',
    icon: <FormatItalicIcon />,
    run: command(toggleEmphasisCommand),
  },
  {
    labelKey: 'editor.strikethrough',
    shortcut: 'Ctrl+Alt+X',
    icon: <StrikethroughSIcon />,
    run: command(toggleStrikethroughCommand),
  },
  {
    labelKey: 'editor.inlineCode',
    shortcut: 'Ctrl+E',
    icon: <CodeIcon />,
    run: command(toggleInlineCodeCommand),
  },
  { labelKey: 'editor.heading', icon: <TitleIcon />, run: command(wrapInHeadingCommand, 2) },
  {
    labelKey: 'editor.bulletedList',
    icon: <FormatListBulletedIcon />,
    run: command(wrapInBulletListCommand),
  },
  {
    labelKey: 'editor.numberedList',
    icon: <FormatListNumberedIcon />,
    run: command(wrapInOrderedListCommand),
  },
  { labelKey: 'editor.quote', icon: <FormatQuoteIcon />, run: command(wrapInBlockquoteCommand) },
  { labelKey: 'editor.codeBlock', icon: <DataObjectIcon />, run: command(createCodeBlockCommand) },
  { labelKey: 'editor.undo', shortcut: 'Ctrl+Z', icon: <UndoIcon />, run: command(undoCommand) },
  { labelKey: 'editor.redo', shortcut: 'Ctrl+Y', icon: <RedoIcon />, run: command(redoCommand) },
];

/** Formatting buttons for a Milkdown editor; they do nothing until it is ready. */
const MarkdownToolbar: FC<{ editor: Editor | undefined }> = ({ editor }) => {
  const { t } = useTranslation();
  const run = (action: Action) => {
    if (!editor) return;
    editor.action(action.run);
    editor.action((ctx) => ctx.get(editorViewCtx).focus());
  };

  return (
    <Stack
      role='toolbar'
      aria-label={t('editor.formattingToolbar')}
      direction='row'
      sx={{ flexWrap: 'wrap' }}
    >
      {ACTIONS.map((action) => (
        <ToolbarButton
          key={action.labelKey}
          label={t(action.labelKey)}
          shortcut={action.shortcut}
          icon={action.icon}
          onClick={() => run(action)}
        />
      ))}
    </Stack>
  );
};

export default MarkdownToolbar;
