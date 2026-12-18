import { useState, type FC } from 'react';
import { Navigate, Link as RouterLink, useParams } from 'react-router';
import { Box, Button, Container, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import SharedForm from '../components/shared/SharedForm';
import SharedLoader from '../components/shared/SharedLoader';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import {
  useCreateShoppingList,
  useListTagsQuery,
  useShoppingListQuery,
  useUpdateShoppingList,
} from '../hooks/useShoppingLists';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useNavigateWithNotice } from '../hooks/useNotice';
import { useAuth } from '../auth/useAuth';
import { listPermissions } from '../utils/permissions';
import { listPath } from '../utils/paths';
import { listDrafts } from '../utils/memoDrafts';
import { copyTitle, type MemoValues } from '../utils/validation';
import type { ShoppingListEntry } from '../api/types';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * A shopping list's edit form (title, description, tags), for its author, MODs and ADMINs;
 * anyone else is sent to the list's page. It works like the memo editor (MemoEditorPage): saves
 * only while the list has the version the changes were made to, keeps changes that can no
 * longer be saved and offers to save them as a new list, and asks before leaving with them.
 */
const ShoppingListEditorPage: FC = () => {
  const { listUuid = '' } = useParams();
  const { t } = useTranslation();
  const query = useShoppingListQuery(listUuid);

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button
        component={RouterLink}
        to={listPath(listUuid)}
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        {t('shoppingList.backToList')}
      </Button>
      <SharedLoader kind='list' query={query} keyOf={(entry) => entry.list.uuid}>
        {(entry, { gone }) => <ShoppingListEditor entry={entry} gone={gone} />}
      </SharedLoader>
    </Container>
  );
};

const ShoppingListEditor: FC<{ entry: ShoppingListEntry; gone: boolean }> = ({ entry, gone }) => {
  const { list } = entry;
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigateWithNotice = useNavigateWithNotice();
  const updateList = useUpdateShoppingList();
  const createList = useCreateShoppingList();
  const { data: tagCounts = [] } = useListTagsQuery();
  // Read once: a draft kept for a list the user may no longer edit is still shown, to save as a
  // new list, instead of being left behind unreachable.
  const [hadDraft] = useState(() => !!user && listDrafts.read(user.uuid, list.uuid) !== null);
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);
  const { canEdit: editable } = listPermissions(entry, user?.uuid);
  const locked = gone || !editable;
  const viewPath = listPath(list.uuid);

  /** Leaves after saving, so without asking about changes. */
  const goTo = (path: string, notice: string) => {
    guard.allowNavigation();
    navigateWithNotice(path, notice);
  };

  // The form calls the description `content`, as for memos.
  const save = async (
    { title, content, tags }: MemoValues,
    { expectedVersion }: { expectedVersion?: number },
  ) => {
    await updateList.mutateAsync({
      listUuid: list.uuid,
      changes: { title, description: content, tags, expectedVersion },
    });
    goTo(viewPath, t('notices.saved', { title }));
  };

  // Titled as a copy, so the lists don't show two by the same name.
  const saveAsNew = async ({ title, content, tags }: MemoValues) => {
    const copy = copyTitle(title);
    const created = await createList.mutateAsync({ title: copy, description: content, tags });
    goTo(listPath(created.uuid), t('notices.savedAsNewList', { title: copy }));
  };

  if (!editable && !dirty && !hadDraft) return <Navigate to={viewPath} replace />;

  return (
    <Box sx={memoSectionSx}>
      <Typography variant='h5' component='h1' gutterBottom>
        {t('listForm.editTitle')}
      </Typography>
      <SharedForm
        kind='list'
        uuid={list.uuid}
        initialValues={{ title: list.title, content: list.description, tags: list.tags }}
        version={list.version}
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

export default ShoppingListEditorPage;
