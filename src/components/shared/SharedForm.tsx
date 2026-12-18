import { useEffect, useRef, useState, type FC, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import TagInput from '../memos/TagInput';
import MarkdownEditor from '../markdown/MarkdownEditor';
import { useAuth } from '../../auth/useAuth';
import type { KindTexts, SharedKind } from '../../hooks/useSharing';
import { onSessionExpired } from '../../api/session';
import { errorMessage, fieldErrors, hasStatus } from '../../api/errors';
import { formatDateTime } from '../../utils/format';
import { listDrafts, readMemoDraft, removeMemoDraft, saveMemoDraft } from '../../utils/memoDrafts';
import {
  hasErrors,
  validateMemo,
  validateShoppingList,
  type FieldErrors,
  type MemoValues,
} from '../../utils/validation';

const EMPTY: MemoValues = { title: '', content: '', tags: [] };

/** Where each kind keeps its drafts, and how its values are checked. */
const KINDS = {
  memo: {
    drafts: { read: readMemoDraft, save: saveMemoDraft, remove: removeMemoDraft },
    validate: validateMemo,
  },
  list: { drafts: listDrafts, validate: validateShoppingList },
} satisfies Record<SharedKind, unknown>;

// Texts that name the kind of item, one flat map each, which i18next-cli can follow.
const CONTENT = {
  memo: 'memoForm.content',
  list: 'listForm.description',
} as const satisfies KindTexts;
const RESTORED_CHANGED_SINCE = {
  memo: 'memoForm.restoredChangedSince',
  list: 'listForm.restoredChangedSince',
} as const satisfies KindTexts;
const CONFLICT = {
  memo: 'memoForm.conflict',
  list: 'listForm.conflict',
} as const satisfies KindTexts;
const SAVE_AS_NEW = {
  memo: 'memoForm.saveAsNew',
  list: 'listForm.saveAsNew',
} as const satisfies KindTexts;
const LOCKED = { memo: 'memoForm.locked', list: 'listForm.locked' } as const satisfies KindTexts;

/** Whether saving `values` would change anything, compared as they would be saved. */
const differs = (values: MemoValues, initial: MemoValues) =>
  values.title.trim() !== initial.title.trim() ||
  values.content.trim() !== initial.content.trim() ||
  values.tags.length !== initial.tags.length ||
  values.tags.some((tag, index) => tag !== initial.tags[index]);

type Props = {
  kind: SharedKind;
  /** The item being edited; leave it out for a new one. Its draft is kept under it. */
  uuid?: string;
  initialValues?: MemoValues;
  /**
   * Values the form starts from instead of `initialValues`, counted as unsaved changes: a
   * copy of another memo. A kept draft still comes first, and discarding it gives these.
   */
  startValues?: MemoValues;
  /** The edited item's current version, following refetches; leave it out for a new one. */
  version?: number;
  /** The user's tags, offered as they type one. */
  tagSuggestions: string[];
  submitLabel: string;
  /**
   * Saves the checked values, with title and content trimmed, and for an edited memo the
   * version they were made to. A rejection shows its field errors on the fields, or its
   * message above the form; a 409 offers to save over the other version or load it.
   */
  onSubmit: (values: MemoValues, options: { expectedVersion?: number }) => Promise<unknown>;
  /**
   * Creates a new memo from the checked values, trimmed like `onSubmit`'s. Offered when the
   * changes can't be saved to the edited memo as they are: it changed meanwhile, or is locked.
   */
  onSaveAsNew?: (values: MemoValues) => Promise<unknown>;
  /**
   * The changes can no longer be saved to the edited memo: it is gone, or the user may no
   * longer edit it. Saving is then disabled, and changes are offered to save as a new memo.
   */
  locked?: boolean;
  /** Where Cancel goes. */
  cancelTo: string;
  autoFocus?: boolean;
  /** Called when the form starts or stops differing from `initialValues`. */
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * A memo's (or other shared item's) title, content and tags, checked like the API checks them
 * before saving.
 * While the form has unsaved changes they are kept on this device as a draft (see
 * memoDrafts), so a reload, a closed tab or an expired session doesn't lose them: the form
 * starts from that draft when the same user opens it again, and says so. Saving, discarding
 * or undoing the changes, or leaving the form within the app, removes the draft.
 *
 * An edit is saved only if the memo still has the version it was made to. When someone
 * changed it meanwhile (the save is refused, or a refetch shows a newer version), the form
 * keeps the changes and offers to save them over the other version, to load that one, or to
 * save them as a new memo. When the memo is locked, only the last of these is left.
 */
const SharedForm: FC<Props> = ({
  kind,
  uuid,
  initialValues = EMPTY,
  startValues,
  version,
  tagSuggestions,
  submitLabel,
  onSubmit,
  onSaveAsNew,
  locked = false,
  cancelTo,
  autoFocus,
  onDirtyChange,
}) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const userUuid = user?.uuid ?? null;
  const draftFor = uuid ?? null;
  const { drafts, validate } = KINDS[kind];
  const [restored] = useState(() => (userUuid ? drafts.read(userUuid, draftFor) : null));
  const [showRestored, setShowRestored] = useState(restored !== null);
  const [values, setValues] = useState<MemoValues>(
    restored?.values ?? startValues ?? initialValues,
  );
  // What the changes were made to. Kept apart from initialValues and version, which follow
  // refetches, so the form can tell that the memo was changed since. A draft kept before
  // memos had versions has no baseVersion: its edit is then compared by content alone.
  const [base, setBase] = useState<MemoValues>(() => restored?.base ?? initialValues);
  const [baseVersion, setBaseVersion] = useState(() => (restored ? restored.baseVersion : version));
  // A save was refused because the memo has another version; the refetch it started brings
  // that version in as `version`.
  const [refused, setRefused] = useState(false);
  // MarkdownEditor only reads its initial value, so discarding a draft remounts it.
  const [editor, setEditor] = useState({ key: 0, content: values.content });
  const [errors, setErrors] = useState<FieldErrors<keyof MemoValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = differs(values, initialValues);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Written on every change rather than debounced, so a reload right after typing loses
  // nothing; content is at most 21845 characters, so this stays cheap. Once the changes are
  // undone (or a restored draft is discarded) there is nothing left to keep.
  useEffect(() => {
    if (!userUuid) return;
    if (dirty) {
      drafts.save(userUuid, draftFor, {
        values,
        base,
        baseVersion,
        savedAt: new Date().toISOString(),
      });
    } else {
      drafts.remove(userUuid, draftFor);
    }
  }, [drafts, userUuid, draftFor, values, base, baseVersion, dirty]);

  // Unmounting within the app means the user saved, deleted or left the memo, or chose to
  // discard the changes, so the draft goes with the form. A reload or a closed tab never
  // unmounts, which is how drafts survive those. An expired session does unmount the form
  // (the user is sent to log in), and there the draft is kept for after logging back in.
  const sessionExpired = useRef(false);
  useEffect(() => {
    if (!userUuid) return;
    const unsubscribe = onSessionExpired(() => {
      sessionExpired.current = true;
    });
    return () => {
      unsubscribe();
      if (!sessionExpired.current) drafts.remove(userUuid, draftFor);
    };
  }, [drafts, userUuid, draftFor]);

  const set = <K extends keyof MemoValues>(field: K, value: MemoValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  /** Starts over from the memo as it is now (or the copy), dropping the changes. */
  const loadCurrent = () => {
    const start = startValues ?? initialValues;
    setValues(start);
    setErrors({});
    setFormError(null);
    setEditor((current) => ({ key: current.key + 1, content: start.content }));
    setBase(initialValues);
    setBaseVersion(version);
    setRefused(false);
    setShowRestored(false);
  };

  /** Checks the values, then hands them to `action` trimmed, showing why it failed if it does. */
  const attempt = async (action: (values: MemoValues) => Promise<unknown>) => {
    const invalid = validate(values);
    setErrors(invalid);
    setFormError(null);
    if (hasErrors(invalid)) return;

    setSaving(true);
    try {
      await action({ ...values, title: values.title.trim(), content: values.content.trim() });
    } catch (error) {
      if (version !== undefined && hasStatus(error, 409)) {
        setRefused(true);
        return;
      }
      const invalidFields = fieldErrors(error);
      setErrors(invalidFields);
      if (!hasErrors(invalidFields)) setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const save = (expectedVersion: number | undefined) =>
    attempt((checked) => onSubmit(checked, { expectedVersion }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!locked) void save(baseVersion);
  };

  const saveAsNew = () => {
    if (onSaveAsNew) void attempt(onSaveAsNew);
  };

  /** Saves the changes over the memo's newest version, which the user has decided to replace. */
  const saveOverCurrent = () => {
    setBase(initialValues);
    setBaseVersion(version);
    setRefused(false);
    void save(version);
  };

  // The memo has a newer version than the changes were made to. After a refused save, the
  // choice waits for the refetch to bring that version in, so neither button acts on an old one.
  const outdated = baseVersion !== undefined && version !== undefined && version > baseVersion;
  // A locked memo can't take the changes in any version, so only the lock is explained then.
  const conflict = (outdated || refused) && !locked;
  const legacyChangedSince =
    restored !== null && baseVersion === undefined && differs(base, initialValues);

  return (
    <Stack component='form' spacing={2} noValidate onSubmit={submit}>
      {showRestored && restored && (
        <Alert
          severity={legacyChangedSince ? 'warning' : 'info'}
          action={
            <Button color='inherit' size='small' onClick={loadCurrent}>
              {t('memoForm.discardThem')}
            </Button>
          }
        >
          {t('memoForm.restored', { date: formatDateTime(restored.savedAt) })}
          {legacyChangedSince && ` ${t(RESTORED_CHANGED_SINCE[kind])}`}
        </Alert>
      )}
      {conflict && (
        <Alert severity='warning'>
          <Box>{t(CONFLICT[kind])}</Box>
          <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
            <Button color='inherit' size='small' onClick={loadCurrent} loading={!outdated}>
              {t('memoForm.loadTheirs')}
            </Button>
            <Button
              color='inherit'
              size='small'
              onClick={saveOverCurrent}
              loading={!outdated || saving}
            >
              {t('memoForm.saveMine')}
            </Button>
            {onSaveAsNew && (
              <Button color='inherit' size='small' onClick={saveAsNew} loading={saving}>
                {t(SAVE_AS_NEW[kind])}
              </Button>
            )}
          </Stack>
        </Alert>
      )}
      {locked && dirty && (
        <Alert
          severity='warning'
          action={
            onSaveAsNew && (
              <Button
                color='inherit'
                size='small'
                onClick={saveAsNew}
                loading={saving}
                sx={{ whiteSpace: 'nowrap' }}
              >
                {t(SAVE_AS_NEW[kind])}
              </Button>
            )
          }
        >
          {t(LOCKED[kind])}
        </Alert>
      )}
      {formError && <Alert severity='error'>{formError}</Alert>}
      <TextField
        label={t('memoForm.title')}
        autoFocus={autoFocus}
        value={values.title}
        onChange={(event) => set('title', event.target.value)}
        error={!!errors.title}
        helperText={errors.title}
      />
      <MarkdownEditor
        key={editor.key}
        label={t(CONTENT[kind])}
        initialValue={editor.content}
        onChange={(content) => set('content', content)}
        error={!!errors.content}
        helperText={errors.content}
      />
      {/* Padding, not margin: the Stack's own margin rule on its children would win over mt. */}
      <Box sx={{ pt: 1 }}>
        <TagInput
          value={values.tags}
          onChange={(tags) => set('tags', tags)}
          suggestions={tagSuggestions}
          error={errors.tags}
        />
      </Box>
      <Stack direction='row' spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button component={RouterLink} to={cancelTo}>
          {t('common.cancel')}
        </Button>
        <Button type='submit' variant='contained' loading={saving} disabled={locked}>
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  );
};

export default SharedForm;
