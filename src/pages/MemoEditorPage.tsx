import { useState, type FC } from 'react';
import { Navigate, Link as RouterLink, useNavigate, useParams } from 'react-router';
import { Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import MemoAssignees from '../components/memos/MemoAssignees';
import MemoForm from '../components/memos/MemoForm';
import MemoLoader from '../components/memos/MemoLoader';
import MemoMeta from '../components/memos/MemoMeta';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useUpdateMemo } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useAuth } from '../auth/useAuth';
import { canDeleteMemo, canEditMemo, isAuthor } from '../utils/permissions';
import { memoPath } from '../utils/paths';
import type { MemoListItem } from '../api/types';
import type { MemoValues } from '../utils/validation';
import type { NoticeState } from '../hooks/useNotice';

/**
 * A memo's edit form, for its author, MODs and ADMINs; anyone else is sent to the memo's
 * page. A Delete button for its author and ADMINs, and below it who the memo is shared
 * with. Returns to the memo after saving or cancelling, to the list after deleting it.
 * Asks before leaving with unsaved changes. Saves only while the memo has the version the
 * changes were made to (see MemoForm).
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
      <MemoLoader memoUuid={memoUuid}>{(item) => <MemoEditor item={item} />}</MemoLoader>
    </Container>
  );
};

const MemoEditor: FC<{ item: MemoListItem }> = ({ item }) => {
  const { memo, role } = item;
  const { user } = useAuth();
  const navigate = useNavigate();
  const updateMemo = useUpdateMemo();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);
  const author = isAuthor(memo, user?.uuid);
  const editable = canEditMemo(role, author);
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

  if (!editable) return <Navigate to={viewPath} replace />;

  return (
    <>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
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
          submitLabel='Save changes'
          onSubmit={save}
          cancelTo={viewPath}
          onDirtyChange={setDirty}
        />
        <UnsavedChangesDialog {...guard.dialog} />
      </Paper>
      <Paper sx={{ p: { xs: 3, sm: 4 }, mt: 3 }}>
        <MemoAssignees item={item} onLeft={(left) => goTo('/memos', `You left “${left.title}”`)} />
      </Paper>
    </>
  );
};

export default MemoEditorPage;
