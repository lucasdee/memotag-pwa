import { lazy, Suspense, type FC } from 'react';
import { Skeleton } from '@mui/material';

// Milkdown loads in its own chunk, the first time a memo is edited.
const MilkdownEditor = lazy(() => import('./MilkdownEditor'));

export type MarkdownEditorProps = {
  /** The field's visible label and accessible name. */
  label: string;
  /** The markdown to start with. Later changes to it are ignored. */
  initialValue: string;
  /** Called with the markdown after every edit; never called for untouched content. */
  onChange: (markdown: string) => void;
  error?: boolean;
  helperText?: string;
};

/** A markdown field with a formatting toolbar, like a TextField for markdown. */
const MarkdownEditor: FC<MarkdownEditorProps> = (props) => (
  <Suspense
    fallback={<Skeleton variant='rounded' height={210} aria-label={`Loading ${props.label}`} />}
  >
    <MilkdownEditor {...props} />
  </Suspense>
);

export default MarkdownEditor;
