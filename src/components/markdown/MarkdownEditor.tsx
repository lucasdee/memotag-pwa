import { lazy, Suspense, type FC } from 'react';
import { Skeleton } from '@mui/material';
import { useTranslation } from 'react-i18next';

// Milkdown loads in its own chunk, the first time a memo is edited.
const MarkdownField = lazy(() => import('./MarkdownField'));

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

/**
 * A markdown field, like a TextField for markdown. It shows the content formatted, with a
 * formatting toolbar, or as markdown source with line numbers; the user switches between
 * them, and the last choice is remembered on this device.
 */
const MarkdownEditor: FC<MarkdownEditorProps> = (props) => {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <Skeleton
          variant='rounded'
          height={210}
          aria-label={t('editor.loading', { label: props.label })}
        />
      }
    >
      <MarkdownField {...props} />
    </Suspense>
  );
};

export default MarkdownEditor;
