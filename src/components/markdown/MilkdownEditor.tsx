import { useEffect, useId, useLayoutEffect, useRef, useState, type FC } from 'react';
import { Box, Divider, FormControl, FormHelperText, FormLabel } from '@mui/material';
import { editorViewCtx } from '@milkdown/kit/core';
import { createMemoEditor } from './createMemoEditor';
import { markdownSx } from './markdownSx';
import { useMilkdown } from './useMilkdown';
import MarkdownToolbar from './MarkdownToolbar';
import type { MarkdownEditorProps } from './MarkdownEditor';

/** The Milkdown editor behind MarkdownEditor, laid out like an outlined TextField. */
const MilkdownEditor: FC<MarkdownEditorProps> = ({
  label,
  initialValue,
  onChange,
  error = false,
  helperText,
}) => {
  const id = useId();
  const labelId = `${id}-label`;
  const helperId = `${id}-helper`;
  const [focused, setFocused] = useState(false);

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
    if (helperText) dom.setAttribute('aria-describedby', helperId);
    else dom.removeAttribute('aria-describedby');
  }, [editor, error, helperText, helperId]);

  const focusEditor = () => editor?.action((ctx) => ctx.get(editorViewCtx).focus());

  return (
    <FormControl
      fullWidth
      error={error}
      focused={focused}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <FormLabel id={labelId} onClick={focusEditor} sx={{ mb: 0.5 }}>
        {label}
      </FormLabel>
      <Box
        sx={(theme) => ({
          border: 1,
          borderRadius: 1,
          borderColor: error
            ? theme.palette.error.main
            : theme.palette.mode === 'dark'
              ? 'rgba(255, 255, 255, 0.23)'
              : 'rgba(0, 0, 0, 0.23)',
          '&:hover': { borderColor: error ? undefined : theme.palette.text.primary },
          '&:focus-within': {
            borderColor: error ? theme.palette.error.main : theme.palette.primary.main,
            boxShadow: `inset 0 0 0 1px ${error ? theme.palette.error.main : theme.palette.primary.main}`,
          },
        })}
      >
        <MarkdownToolbar editor={editor} />
        <Divider />
        <Box sx={{ px: 1.75, py: 1.5, '& .ProseMirror': { minHeight: '7.5em' } }}>
          <Box ref={rootRef} sx={markdownSx} />
        </Box>
      </Box>
      {helperText && <FormHelperText id={helperId}>{helperText}</FormHelperText>}
    </FormControl>
  );
};

export default MilkdownEditor;
