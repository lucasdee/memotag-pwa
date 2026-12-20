import { lazy, Suspense, useEffect, useState, type FC } from 'react';
import type LoadedMilkdownViewer from './MilkdownViewer';
import ClampedBox from './ClampedBox';
import PlainMarkdown from './PlainMarkdown';

/** The viewer once its chunk has loaded, which viewers mounted after that render directly. */
let loadedViewer: typeof LoadedMilkdownViewer | undefined;

const loadMilkdownViewer = () =>
  import('./MilkdownViewer').then((module) => {
    loadedViewer = module.default;
    return module;
  });

// Milkdown loads in its own chunk: when a page that shows markdown opens (MarkdownViewerPreload),
// else the first time content is shown.
const LazyMilkdownViewer = lazy(loadMilkdownViewer);

/** Renders nothing. Starts loading the formatter, so content the page shows later formats sooner. */
export const MarkdownViewerPreload: FC = () => {
  // A failed load is left to the viewer, whose own import runs when content shows.
  useEffect(() => void loadMilkdownViewer().catch(() => undefined), []);
  return null;
};

type Props = {
  /** The memo content, in markdown. */
  value: string;
  /** Lines to show at most, for a preview. Without it, everything shows. */
  maxLines?: number;
  /** Called when the content starts or stops being cut off by `maxLines`. */
  onOverflowChange?: (overflowing: boolean) => void;
};

/** Memo content, formatted from its markdown; plain text until the formatter has loaded. */
const MarkdownViewer: FC<Props> = ({ value, maxLines, onOverflowChange }) => {
  // A lazy component suspends on its first render even when its chunk has loaded, and React
  // then holds the formatted content back until 300 ms after the fallback showed. Once loaded,
  // the viewer renders directly. Picked once: switching would remount it and its editor.
  const [Viewer] = useState(() => loadedViewer ?? LazyMilkdownViewer);
  return (
    <ClampedBox maxLines={maxLines} onOverflowChange={onOverflowChange}>
      <Suspense fallback={<PlainMarkdown value={value} />}>
        <Viewer value={value} />
      </Suspense>
    </ClampedBox>
  );
};

export default MarkdownViewer;
