import { useState, type FC } from 'react';
import { Box, Container, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SharedForm from '../components/shared/SharedForm';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateShoppingList, useListTagsQuery } from '../hooks/useShoppingLists';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useNavigateWithNotice } from '../hooks/useNotice';
import { listPath } from '../utils/paths';
import type { MemoValues } from '../utils/validation';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * Creates a shopping list; the user becomes its ADMIN. Opens the new list on success, and asks
 * before leaving once anything has been entered, like creating a memo.
 */
const CreateShoppingListPage: FC = () => {
  const { t } = useTranslation();
  const navigateWithNotice = useNavigateWithNotice();
  const createList = useCreateShoppingList();
  const { data: tagCounts = [] } = useListTagsQuery();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  // The form calls the description `content`, as for memos.
  const create = async ({ title, content, tags }: MemoValues) => {
    const created = await createList.mutateAsync({ title, description: content, tags });
    guard.allowNavigation();
    // Replaced, so Back from the new list doesn't reopen this form.
    navigateWithNotice(listPath(created.uuid), t('notices.created', { title }), {
      replace: true,
    });
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Box sx={memoSectionSx}>
        <Typography variant='h5' component='h1' gutterBottom>
          {t('shoppingLists.new')}
        </Typography>
        <SharedForm
          kind='list'
          tagSuggestions={tagCounts.map((tag) => tag.name)}
          submitLabel={t('listForm.create')}
          onSubmit={create}
          cancelTo='/shopping-lists'
          autoFocus
          onDirtyChange={setDirty}
        />
      </Box>
      <UnsavedChangesDialog {...guard.dialog} />
    </Container>
  );
};

export default CreateShoppingListPage;
