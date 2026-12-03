import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router';
import { Alert, Button, Stack, TextField } from '@mui/material';
import TagInput from './TagInput';
import MarkdownEditor from '../markdown/MarkdownEditor';
import { useAuth } from '../../auth/useAuth';
import { useTagsQuery } from '../../hooks/useMemos';
import { onSessionExpired } from '../../api/session';
import { errorMessage, fieldErrors } from '../../api/errors';
import { formatDateTime } from '../../utils/format';
import { readMemoDraft, removeMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';
import { hasErrors, validateMemo, type FieldErrors, type MemoValues } from '../../utils/validation';

const EMPTY: MemoValues = { title: '', content: '', tags: [] };

/** Whether saving `values` would change anything, compared as they would be saved. */
const differs = (values: MemoValues, initial: MemoValues) =>
  values.title.trim() !== initial.title.trim() ||
  values.content.trim() !== initial.content.trim() ||
  values.tags.length !== initial.tags.length ||
  values.tags.some((tag, index) => tag !== initial.tags[index]);

type Props = {
  /** The memo being edited; leave it out for a new memo. Its draft is kept under it. */
  memoUuid?: string;
  initialValues?: MemoValues;
  submitLabel: string;
  /**
   * Saves the checked values, with title and content trimmed. A rejection shows its
   * field errors on the fields, or its message above the form.
   */
  onSubmit: (values: MemoValues) => Promise<unknown>;
  /** Where Cancel goes. */
  cancelTo: string;
  autoFocus?: boolean;
  /** Called when the form starts or stops differing from `initialValues`. */
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * A memo's title, content and tags, checked like the API checks them before saving.
 * When the session expires with unsaved changes, they are kept on this device as a draft
 * (see memoDrafts), and the form starts from that draft when the same user opens it again.
 */
const MemoForm: FC<Props> = ({
  memoUuid,
  initialValues = EMPTY,
  submitLabel,
  onSubmit,
  cancelTo,
  autoFocus,
  onDirtyChange,
}) => {
  const { user } = useAuth();
  const userUuid = user?.uuid ?? null;
  const draftFor = memoUuid ?? null;
  const { data: tagCounts = [] } = useTagsQuery();
  const [restored] = useState(() => (userUuid ? readMemoDraft(userUuid, draftFor) : null));
  const [showRestored, setShowRestored] = useState(restored !== null);
  const [values, setValues] = useState<MemoValues>(restored?.values ?? initialValues);
  // MarkdownEditor only reads its initial value, so discarding a draft remounts it.
  const [editor, setEditor] = useState({ key: 0, content: values.content });
  const [errors, setErrors] = useState<FieldErrors<keyof MemoValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = differs(values, initialValues);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // The draft now lives in the form; leaving without saving discards it, as any change.
  useEffect(() => {
    if (restored && userUuid) removeMemoDraft(userUuid, draftFor);
  }, [restored, userUuid, draftFor]);

  // Read when the session expires, which happens outside React.
  const latest = useRef({ values, initialValues, dirty });
  useEffect(() => {
    latest.current = { values, initialValues, dirty };
  });

  useEffect(() => {
    if (!userUuid) return;
    return onSessionExpired(() => {
      const { values, initialValues, dirty } = latest.current;
      if (!dirty) return;
      saveMemoDraft(userUuid, draftFor, {
        values,
        base: initialValues,
        savedAt: new Date().toISOString(),
      });
    });
  }, [userUuid, draftFor]);

  const set = <K extends keyof MemoValues>(field: K, value: MemoValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const discardRestored = () => {
    setValues(initialValues);
    setErrors({});
    setEditor((current) => ({ key: current.key + 1, content: initialValues.content }));
    setShowRestored(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateMemo(values);
    setErrors(invalid);
    setFormError(null);
    if (hasErrors(invalid)) return;

    setSaving(true);
    try {
      await onSubmit({ ...values, title: values.title.trim(), content: values.content.trim() });
    } catch (error) {
      const invalidFields = fieldErrors(error);
      setErrors(invalidFields);
      if (!hasErrors(invalidFields)) setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const changedSince = restored !== null && differs(restored.base, initialValues);

  return (
    <Stack component='form' spacing={2} noValidate onSubmit={submit}>
      {showRestored && restored && (
        <Alert
          severity={changedSince ? 'warning' : 'info'}
          action={
            <Button color='inherit' size='small' onClick={discardRestored}>
              Discard them
            </Button>
          }
        >
          Restored the changes you hadn’t saved when your session ended (
          {formatDateTime(restored.savedAt)}).
          {changedSince && ' The memo has been changed since; saving replaces those changes.'}
        </Alert>
      )}
      {formError && <Alert severity='error'>{formError}</Alert>}
      <TextField
        label='Title'
        autoFocus={autoFocus}
        value={values.title}
        onChange={(event) => set('title', event.target.value)}
        error={!!errors.title}
        helperText={errors.title}
      />
      <MarkdownEditor
        key={editor.key}
        label='Content'
        initialValue={editor.content}
        onChange={(content) => set('content', content)}
        error={!!errors.content}
        helperText={errors.content}
      />
      <TagInput
        value={values.tags}
        onChange={(tags) => set('tags', tags)}
        suggestions={tagCounts.map((tag) => tag.name)}
        error={errors.tags}
      />
      <Stack direction='row' spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button component={RouterLink} to={cancelTo}>
          Cancel
        </Button>
        <Button type='submit' variant='contained' loading={saving}>
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  );
};

export default MemoForm;
