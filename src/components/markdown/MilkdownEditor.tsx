import { useEffect, useLayoutEffect, useRef, type FC } from 'react';
import { createPortal } from 'react-dom';
import { Box } from '@mui/material';
import { editorViewCtx } from '@milkdown/kit/core';
import { createMemoEditor } from './createMemoEditor';
import { markdownSx } from './markdownSx';
import { useMilkdown } from './useMilkdown';
import MarkdownToolbar from './MarkdownToolbar';
import type { EditorSurfaceProps } from './editorSurface';

/** The formatted (WYSIWYG) editor in MarkdownField: Milkdown with a formatting toolbar. */
const MilkdownEditor: FC<EditorSurfaceProps> = ({
  initialValue,
  onChange,
  labelId,
  describedBy,
  error,
  focusRef,
  toolbarSlot,
}) => {
  // The editor is created once, so it calls the latest onChange through a ref.
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });

  const { rootRef, editor } = useMilkdown((root) =>
    createMemoEditor({
      root,
      value: initialValue,
      editable: {
        onChange: (markdown) => onChangeRef.current(markdown),
        attributes: { 'aria-labelledby': labelId, 'aria-multiline': 'true' },
      },
    }),
  );

  // These change after the editor is created, so they go straight onto its element.
  useEffect(() => {
    if (!editor) return;
    const dom = editor.action((ctx) => ctx.get(editorViewCtx).dom);
    dom.setAttribute('aria-invalid', String(error));
    if (describedBy) dom.setAttribute('aria-describedby', describedBy);
    else dom.removeAttribute('aria-describedby');
  }, [editor, error, describedBy]);

  useEffect(() => {
    if (!editor) return;
    focusRef.current = () => editor.action((ctx) => ctx.get(editorViewCtx).focus());
    return () => {
      focusRef.current = undefined;
    };
  }, [editor, focusRef]);

  return (
    <>
      {toolbarSlot && createPortal(<MarkdownToolbar editor={editor} />, toolbarSlot)}
      <Box sx={{ px: 1.75, py: 1.5, '& .ProseMirror': { minHeight: '7.5em' } }}>
        <Box ref={rootRef} sx={markdownSx} />
      </Box>
    </>
  );
};

export default MilkdownEditor;
