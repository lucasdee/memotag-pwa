import { useEffect, useLayoutEffect, useRef, type FC } from 'react';
import { Box } from '@mui/material';
import { rootDOMCtx } from '@milkdown/kit/core';
import { replaceAll } from '@milkdown/kit/utils';
import { createMemoEditor } from './createMemoEditor';
import { markdownSx } from './markdownSx';
import { useMilkdown } from './useMilkdown';
import PlainMarkdown from './PlainMarkdown';

/** Memo markdown, formatted by a read-only Milkdown editor; plain text until it is ready. */
const MilkdownViewer: FC<{ value: string }> = ({ value }) => {
  // Built off the page and moved in by the layout effect below, in the same commit that
  // removes the plain text. Built in place, it showed beside the plain text until React
  // re-rendered, so the content appeared twice for a moment.
  const { rootRef, editor } = useMilkdown(() =>
    createMemoEditor({ root: document.createElement('div'), value }),
  );
  const shown = useRef(value);

  useLayoutEffect(() => {
    if (editor) rootRef.current?.append(editor.action((ctx) => ctx.get(rootDOMCtx)));
  }, [editor, rootRef]);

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
