import { lazy, Suspense, type FC } from 'react';
import ClampedBox from './ClampedBox';
import PlainMarkdown from './PlainMarkdown';

// Milkdown loads in its own chunk, the first time a memo is shown.
const MilkdownViewer = lazy(() => import('./MilkdownViewer'));

type Props = {
  /** The memo content, in markdown. */
  value: string;
  /** Lines to show at most, for a preview. Without it, everything shows. */
  maxLines?: number;
};

/** Memo content, formatted from its markdown; plain text until the formatter has loaded. */
const MarkdownViewer: FC<Props> = ({ value, maxLines }) => (
  <ClampedBox maxLines={maxLines}>
    <Suspense fallback={<PlainMarkdown value={value} />}>
      <MilkdownViewer value={value} />
    </Suspense>
  </ClampedBox>
);

export default MarkdownViewer;
