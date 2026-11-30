import { useEffect, useRef, type FC } from 'react';
import { Box } from '@mui/material';
import { replaceAll } from '@milkdown/kit/utils';
import { createMemoEditor } from './createMemoEditor';
import { markdownSx } from './markdownSx';
import { useMilkdown } from './useMilkdown';
import PlainMarkdown from './PlainMarkdown';

/** Memo markdown, formatted by a read-only Milkdown editor. */
const MilkdownViewer: FC<{ value: string }> = ({ value }) => {
  const { rootRef, editor } = useMilkdown((root) => createMemoEditor({ root, value }));
  const shown = useRef(value);

  useEffect(() => {
    if (!editor || value === shown.current) return;
    shown.current = value;
    editor.action(replaceAll(value));
  }, [editor, value]);

  return (
    <>
      {!editor && <PlainMarkdown value={value} />}
      <Box ref={rootRef} sx={markdownSx} />
    </>
  );
};

export default MilkdownViewer;
