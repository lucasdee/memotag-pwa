import { useEffect, useLayoutEffect, useRef, useState, type FC } from 'react';
import { Box } from '@mui/material';
import { createMarkdownRenderer } from './createMemoEditor';
import { markdownSx } from './markdownSx';
import PlainMarkdown from './PlainMarkdown';

type Render = Awaited<ReturnType<typeof createMarkdownRenderer>>;

// Shared by every viewer, and created as soon as this chunk loads, which the pages that show
// markdown start before their content arrives (MarkdownViewerPreload).
let render: Render | undefined;
const ready = createMarkdownRenderer().then((created) => (render = created));

/** Memo markdown, formatted; plain text until the formatter is ready. */
const MilkdownViewer: FC<{ value: string }> = ({ value }) => {
  const [renderer, setRenderer] = useState(() => render);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!renderer) void ready.then((created) => setRenderer(() => created));
  }, [renderer]);

  // Before the browser paints, so the formatted content shows in the same frame as its box.
  useLayoutEffect(() => {
    if (renderer) rootRef.current?.replaceChildren(renderer(value));
  }, [renderer, value]);

  return (
    <Box sx={markdownSx}>
      {/* ProseMirror's class, for the styles markdownSx gives it as in the editor. */}
      {renderer ? <div ref={rootRef} className='ProseMirror' /> : <PlainMarkdown value={value} />}
    </Box>
  );
};

export default MilkdownViewer;
