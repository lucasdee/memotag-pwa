import { lazy, Suspense, useId, useRef, useState, type FC } from 'react';
import {
  Box,
  Divider,
  FormControl,
  FormHelperText,
  FormLabel,
  Skeleton,
  Stack,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import MilkdownEditor from './MilkdownEditor';
import EditorModeSwitch from './EditorModeSwitch';
import { useEditorMode } from './useEditorMode';
import type { EditorSurfaceProps } from './editorSurface';
import type { MarkdownEditorProps } from './MarkdownEditor';

// CodeMirror loads in its own chunk, the first time someone switches to markdown.
const RawMarkdownEditor = lazy(() => import('./RawMarkdownEditor'));

/**
 * The field behind MarkdownEditor, laid out like an outlined TextField. It shows the
 * content formatted (Milkdown) or as markdown source with line numbers (CodeMirror), and
 * switching between them starts the other editor from the latest markdown.
 */
const MarkdownField: FC<MarkdownEditorProps> = ({
  label,
  initialValue,
  onChange,
  error = false,
  helperText,
}) => {
  const { t } = useTranslation();
  const id = useId();
  const labelId = `${id}-label`;
  const helperId = `${id}-helper`;
  const [focused, setFocused] = useState(false);
  const [mode, setMode] = useEditorMode();
  // What the editor shown after a switch starts from. Switching itself reports nothing,
  // so untouched content is still saved exactly as it was.
  const [markdown, setMarkdown] = useState(initialValue);
  const focusRef = useRef<() => void>(undefined);
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null);

  const surface: EditorSurfaceProps = {
    initialValue: markdown,
    onChange: (next) => {
      setMarkdown(next);
      onChange(next);
    },
    labelId,
    describedBy: helperText ? helperId : undefined,
    error,
    focusRef,
    toolbarSlot,
  };

  return (
    <FormControl
      fullWidth
      error={error}
      focused={focused}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <FormLabel id={labelId} onClick={() => focusRef.current?.()} sx={{ mb: 0.5 }}>
        {label}
      </FormLabel>
      <Box
        sx={(theme) => {
          const focusColor = error ? theme.palette.error.main : theme.palette.primary.main;
          return {
            // On phones the field runs from one edge of the screen to the other, with lines
            // only above and below it. The negative margin undoes the memo pages' inset there:
            // the container's 16px gutter, less memoSectionSx's -8px margin, plus its 12px padding.
            mx: { xs: -2.5, sm: 0 },
            borderStyle: 'solid',
            borderWidth: { xs: '1px 0', sm: '1px' },
            borderRadius: { xs: 0, sm: 1 },
            borderColor: error
              ? theme.palette.error.main
              : theme.palette.mode === 'dark'
                ? 'rgba(255, 255, 255, 0.23)'
                : 'rgba(0, 0, 0, 0.23)',
            '&:hover': { borderColor: error ? undefined : theme.palette.text.primary },
            '&:focus-within': {
              borderColor: focusColor,
              // Thickens the lines that are drawn, as an outlined TextField does when focused.
              boxShadow: {
                xs: `inset 0 1px 0 ${focusColor}, inset 0 -1px 0 ${focusColor}`,
                sm: `inset 0 0 0 1px ${focusColor}`,
              },
            },
          };
        }}
      >
        {/* The switch stays put while the editors change, so it keeps focus. */}
        <Stack direction='row' sx={{ flexWrap: 'wrap', alignItems: 'center', px: 0.5, py: 0.25 }}>
          <Box ref={setToolbarSlot} sx={{ display: 'flex', flexGrow: 1 }} />
          <EditorModeSwitch mode={mode} onChange={setMode} />
        </Stack>
        <Divider />
        {mode === 'formatted' ? (
          <MilkdownEditor {...surface} />
        ) : (
          <Suspense
            fallback={
              <Skeleton
                variant='rectangular'
                height={144}
                aria-label={t('editor.loading', { label })}
              />
            }
          >
            <RawMarkdownEditor {...surface} />
          </Suspense>
        )}
      </Box>
      {helperText && <FormHelperText id={helperId}>{helperText}</FormHelperText>}
    </FormControl>
  );
};

export default MarkdownField;
