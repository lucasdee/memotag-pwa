import { useState, type FC } from 'react';
import { Navigate, Link as RouterLink, useParams } from 'react-router';
import { Box, Button, Container, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import SharedForm from '../components/shared/SharedForm';
import SharedLoader from '../components/shared/SharedLoader';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateMemo, useMemoQuery, useTagsQuery, useUpdateMemo } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useAuth } from '../auth/useAuth';
import { memoPermissions } from '../utils/permissions';
import { memoPath } from '../utils/paths';
import { readMemoDraft } from '../utils/memoDrafts';
import type { MemoListItem } from '../api/types';
import { copyTitle, type MemoValues } from '../utils/validation';
import { useNavigateWithNotice } from '../hooks/useNotice';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * A memo's edit form, for its author, MODs and ADMINs; anyone else is sent to the memo's
 * page. Deleting the memo and who it is shared with are on the memo's page only. Returns to
 * the memo after saving or cancelling. Asks before leaving with unsaved changes. Saves only
 * while the memo has the version the changes were made to (see SharedForm).
 *
 * Changes that can't be saved to the memo any more (a refetch finds it gone, or the user's
 * role no longer lets them edit it) stay in the form, which offers to save them as a new
 * memo. Only someone without changes, or a kept draft, who may not edit is sent away.
 */
const MemoEditorPage: FC = () => {
  const { memoUuid = '' } = useParams();
  const { t } = useTranslation();
  const query = useMemoQuery(memoUuid);

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button
        component={RouterLink}
        to={memoPath(memoUuid)}
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        {t('memo.backToMemo')}
      </Button>
      <SharedLoader kind='memo' query={query} keyOf={(item) => item.memo.uuid}>
        {(item, { gone }) => <MemoEditor item={item} gone={gone} />}
      </SharedLoader>
    </Container>
  );
};

const MemoEditor: FC<{ item: MemoListItem; gone: boolean }> = ({ item, gone }) => {
  const { memo } = item;
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigateWithNotice = useNavigateWithNotice();
  const updateMemo = useUpdateMemo();
  const createMemo = useCreateMemo();
  const { data: tagCounts = [] } = useTagsQuery();
  // Read once: a draft kept for a memo the user may no longer edit is still shown, to save
  // as a new memo, instead of being left behind unreachable.
  const [hadDraft] = useState(() => !!user && readMemoDraft(user.uuid, memo.uuid) !== null);
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);
  const { canEdit: editable } = memoPermissions(item, user?.uuid);
  const locked = gone || !editable;
  const viewPath = memoPath(memo.uuid);

  /** Leaves after saving the memo, so without asking about changes. */
  const goTo = (path: string, notice: string) => {
    guard.allowNavigation();
    navigateWithNotice(path, notice);
  };

  const save = async (values: MemoValues, { expectedVersion }: { expectedVersion?: number }) => {
    await updateMemo.mutateAsync({ memoUuid: memo.uuid, changes: { ...values, expectedVersion } });
    goTo(viewPath, t('notices.saved', { title: values.title }));
  };

  // Titled as a copy, so the list doesn't show two memos by the same name.
  const saveAsNew = async (values: MemoValues) => {
    const title = copyTitle(values.title);
    const created = await createMemo.mutateAsync({ ...values, title });
    goTo(memoPath(created.uuid), t('notices.savedAsNew', { title }));
  };

  if (!editable && !dirty && !hadDraft) return <Navigate to={viewPath} replace />;

  return (
    <Box sx={memoSectionSx}>
      <Typography variant='h5' component='h1' gutterBottom>
        {t('memoForm.editTitle')}
      </Typography>
      <SharedForm
        kind='memo'
        uuid={memo.uuid}
        initialValues={{ title: memo.title, content: memo.content, tags: memo.tags }}
        version={memo.version}
        tagSuggestions={tagCounts.map((tag) => tag.name)}
        locked={locked}
        onSaveAsNew={saveAsNew}
        submitLabel={t('memoForm.saveChanges')}
        onSubmit={save}
        cancelTo={viewPath}
        onDirtyChange={setDirty}
      />
      <UnsavedChangesDialog {...guard.dialog} />
    </Box>
  );
};

export default MemoEditorPage;
