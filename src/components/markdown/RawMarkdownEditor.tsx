import { useEffect, useEffectEvent, useRef, useState, type FC } from 'react';
import { createPortal } from 'react-dom';
import { Box, Stack, useTheme, type Theme } from '@mui/material';
import { useTranslation } from 'react-i18next';
import RedoIcon from '@mui/icons-material/Redo';
import UndoIcon from '@mui/icons-material/Undo';
import { defaultKeymap, history, historyKeymap, redo, undo } from '@codemirror/commands';
import { syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { markdownHighlight, markdownLanguage, rawEditorTheme } from './codemirrorMarkdown';
import { ToolbarButton } from './ToolbarButton';
import type { EditorSurfaceProps } from './editorSurface';

/** The editor's look and syntax colours for the app's theme. */
const themeColours = (theme: Theme) => [
  syntaxHighlighting(markdownHighlight(theme)),
  rawEditorTheme(theme),
];

/**
 * The markdown source editor in MarkdownField: CodeMirror with line numbers and syntax
 * colours. Tab isn't bound, so it moves focus on, out of the field.
 */
const RawMarkdownEditor: FC<EditorSurfaceProps> = ({
  initialValue,
  onChange,
  labelId,
  describedBy,
  error,
  focusRef,
  toolbarSlot,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(undefined);
  // Hold the textbox's ARIA attributes and the theme's colours, which change after the
  // editor is created (the theme when the system switches between light and dark).
  const [attributes] = useState(() => new Compartment());
  const [colours] = useState(() => new Compartment());

  const reportChange = useEffectEvent((markdown: string) => onChange(markdown));
  const createView = useEffectEvent(
    (parent: HTMLElement) =>
      new EditorView({
        parent,
        state: EditorState.create({
          doc: initialValue,
          extensions: [
            lineNumbers(),
            EditorView.lineWrapping,
            history(),
            keymap.of([...defaultKeymap, ...historyKeymap]),
            markdownLanguage,
            colours.of(themeColours(theme)),
            attributes.of([]),
            EditorView.updateListener.of((update) => {
              if (update.docChanged) reportChange(update.state.doc.toString());
            }),
          ],
        }),
      }),
  );

  useEffect(() => {
    const view = createView(rootRef.current!);
    viewRef.current = view;
    focusRef.current = () => view.focus();
    return () => {
      view.destroy();
      viewRef.current = undefined;
      focusRef.current = undefined;
    };
  }, [focusRef]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: attributes.reconfigure(
        // CodeMirror already makes it a multiline textbox.
        EditorView.contentAttributes.of({
          'aria-labelledby': labelId,
          'aria-invalid': String(error),
          ...(describedBy && { 'aria-describedby': describedBy }),
        }),
      ),
    });
  }, [attributes, labelId, error, describedBy]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: colours.reconfigure(themeColours(theme)) });
  }, [colours, theme]);

  const run = (command: (view: EditorView) => boolean) => {
    const view = viewRef.current;
    if (!view) return;
    command(view);
    view.focus();
  };

  return (
    <>
      {toolbarSlot &&
        createPortal(
          <Stack role='toolbar' aria-label={t('editor.editingToolbar')} direction='row'>
            <ToolbarButton
              label={t('editor.undo')}
              shortcut='Ctrl+Z'
              icon={<UndoIcon />}
              onClick={() => run(undo)}
            />
            <ToolbarButton
              label={t('editor.redo')}
              shortcut='Ctrl+Y'
              icon={<RedoIcon />}
              onClick={() => run(redo)}
            />
          </Stack>,
          toolbarSlot,
        )}
      <Box ref={rootRef} />
    </>
  );
};

export default RawMarkdownEditor;
