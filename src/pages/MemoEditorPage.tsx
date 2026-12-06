import { useState, type FC } from 'react';
import { Navigate, Link as RouterLink, useNavigate, useParams } from 'react-router';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import MemoAssignees from '../components/memos/MemoAssignees';
import MemoForm from '../components/memos/MemoForm';
import MemoLoader from '../components/memos/MemoLoader';
import MemoMeta from '../components/memos/MemoMeta';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateMemo, useUpdateMemo } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useAuth } from '../auth/useAuth';
import { canDeleteMemo, canEditMemo, isAuthor } from '../utils/permissions';
import { memoPath } from '../utils/paths';
import { readMemoDraft } from '../utils/memoDrafts';
import type { MemoListItem } from '../api/types';
import { copyTitle, type MemoValues } from '../utils/validation';
import type { NoticeState } from '../hooks/useNotice';

/**
 * A memo's edit form, for its author, MODs and ADMINs; anyone else is sent to the memo's
 * page. A Delete button for its author and ADMINs, and below it who the memo is shared
 * with. Returns to the memo after saving or cancelling, to the list after deleting it.
 * Asks before leaving with unsaved changes. Saves only while the memo has the version the
 * changes were made to (see MemoForm).
 *
 * Changes that can't be saved to the memo any more (a refetch finds it gone, or the user's
 * role no longer lets them edit it) stay in the form, which offers to save them as a new
 * memo. Only someone without changes, or a kept draft, who may not edit is sent away.
 */
const MemoEditorPage: FC = () => {
  const { memoUuid = '' } = useParams();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button
        component={RouterLink}
        to={memoPath(memoUuid)}
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        Back to memo
      </Button>
      <MemoLoader memoUuid={memoUuid}>
        {(item, { gone }) => <MemoEditor item={item} gone={gone} />}
      </MemoLoader>
    </Container>
  );
};

const MemoEditor: FC<{ item: MemoListItem; gone: boolean }> = ({ item, gone }) => {
  const { memo, role } = item;
  const { user } = useAuth();
  const navigate = useNavigate();
  const updateMemo = useUpdateMemo();
  const createMemo = useCreateMemo();
  // Read once: a draft kept for a memo the user may no longer edit is still shown, to save
  // as a new memo, instead of being left behind unreachable.
  const [hadDraft] = useState(() => !!user && readMemoDraft(user.uuid, memo.uuid) !== null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);
  const author = isAuthor(memo, user?.uuid);
  const editable = canEditMemo(role, author);
  const locked = gone || !editable;
  const deletable = canDeleteMemo(role, author);
  const viewPath = memoPath(memo.uuid);

  /** Leaves after saving, deleting or leaving the memo, so without asking about changes. */
  const goTo = (path: string, notice: string) => {
    const state: NoticeState = { notice };
    guard.allowNavigation();
    navigate(path, { state });
  };

  const save = async (values: MemoValues, { expectedVersion }: { expectedVersion?: number }) => {
    await updateMemo.mutateAsync({ memoUuid: memo.uuid, changes: { ...values, expectedVersion } });
    goTo(viewPath, `Saved “${values.title}”`);
  };

  // Titled as a copy, so the list doesn't show two memos by the same name.
  const saveAsNew = async (values: MemoValues) => {
    const title = copyTitle(values.title);
    const created = await createMemo.mutateAsync({ ...values, title });
    goTo(memoPath(created.uuid), `Saved your changes as a new memo, “${title}”`);
  };

  if (!editable && !dirty && !hadDraft) return <Navigate to={viewPath} replace />;

  return (
    <>
      <Box sx={{ p: { xs: 1.5, sm: 2 }, m: { xs: -1, sm: 0 } }}>
        <Stack direction='row' spacing={2} sx={{ justifyContent: 'space-between' }}>
          <Typography variant='h5' component='h1' gutterBottom>
            Edit memo
          </Typography>
          {deletable && (
            <Button
              color='error'
              startIcon={<DeleteOutlinedIcon />}
              onClick={() => setConfirmingDelete(true)}
              sx={{ flexShrink: 0, alignSelf: 'flex-start' }}
            >
              Delete
            </Button>
          )}
        </Stack>
        <DeleteMemoDialog
          memo={confirmingDelete ? memo : null}
          onClose={() => setConfirmingDelete(false)}
          onDeleted={(deleted) => goTo('/memos', `Deleted “${deleted.title}”`)}
        />
        <MemoMeta item={item} currentUserUuid={user?.uuid} />
        <MemoForm
          memoUuid={memo.uuid}
          initialValues={{ title: memo.title, content: memo.content, tags: memo.tags }}
          version={memo.version}
          locked={locked}
          onSaveAsNew={saveAsNew}
          submitLabel='Save changes'
          onSubmit={save}
          cancelTo={viewPath}
          onDirtyChange={setDirty}
        />
        <UnsavedChangesDialog {...guard.dialog} />
      </Box>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <MemoAssignees item={item} onLeft={(left) => goTo('/memos', `You left “${left.title}”`)} />
      </Paper>
    </>
  );
};

export default MemoEditorPage;
