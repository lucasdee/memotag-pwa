import { useState, type FC } from 'react';
import { useLocation } from 'react-router';
import { Box, Container, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import SharedForm from '../components/shared/SharedForm';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateMemo, useTagsQuery } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import type { MemoValues } from '../utils/validation';
import { copiedValues } from '../utils/memoDrafts';
import { memoPath } from '../utils/paths';
import { useNavigateWithNotice, useNotice } from '../hooks/useNotice';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * Creates a memo; the user becomes its ADMIN. Opens the new memo on success. Asks before
 * leaving once anything has been entered. Opened with a `CopyState`, it starts from a copy
 * of another memo or from what another app shared, which counts as unsaved until it is created.
 */
const CreateMemoPage: FC = () => {
  const navigateWithNotice = useNavigateWithNotice();
  const { t } = useTranslation();
  const location = useLocation();
  const createMemo = useCreateMemo();
  const { data: tagCounts = [] } = useTagsQuery();
  // Read once: useNotice clears the location state when it takes its message over.
  const [copy] = useState(() => copiedValues(location.state));
  const { snackbar } = useNotice();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  const create = async (values: MemoValues) => {
    const created = await createMemo.mutateAsync(values);
    guard.allowNavigation();
    // Replaced, so Back from the new memo doesn't reopen this form (with a copy, still filled).
    navigateWithNotice(memoPath(created.uuid), t('notices.created', { title: values.title }), {
      replace: true,
    });
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Box sx={memoSectionSx}>
        <Typography variant='h5' component='h1' gutterBottom>
          {t('memos.new')}
        </Typography>
        <SharedForm
          kind='memo'
          startValues={copy ?? undefined}
          tagSuggestions={tagCounts.map((tag) => tag.name)}
          submitLabel={t('memoForm.create')}
          onSubmit={create}
          cancelTo='/memos'
          autoFocus
          onDirtyChange={setDirty}
        />
      </Box>
      <UnsavedChangesDialog {...guard.dialog} />
      {snackbar}
    </Container>
  );
};

export default CreateMemoPage;
