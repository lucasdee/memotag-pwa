import type { FC } from 'react';
import { TextField } from '@mui/material';
import type { MarkdownEditorProps } from '../components/markdown/MarkdownEditor';

/**
 * A plain textarea in place of MarkdownEditor, for page tests that type content:
 * jsdom can't type into Milkdown. Use it with
 * `vi.mock('…/components/markdown/MarkdownEditor', () => import('…/test/MarkdownEditorStub'))`.
 * The markdown tests cover the real editor, and the e2e tests type into it.
 */
const MarkdownEditorStub: FC<MarkdownEditorProps> = ({
  label,
  initialValue,
  onChange,
  error,
  helperText,
}) => (
  <TextField
    label={label}
    multiline
    defaultValue={initialValue}
    onChange={(event) => onChange(event.target.value)}
    error={error}
    helperText={helperText}
  />
);

export default MarkdownEditorStub;
