import { useState, type FC } from 'react';
import { Box, Container, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import MemoForm from '../components/memos/MemoForm';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateMemo } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import type { MemoValues } from '../utils/validation';
import { useNavigateWithNotice } from '../hooks/useNotice';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * Creates a memo; the user becomes its ADMIN. Returns to the list on success. Asks before
 * leaving once anything has been entered.
 */
const CreateMemoPage: FC = () => {
  const navigateWithNotice = useNavigateWithNotice();
  const { t } = useTranslation();
  const createMemo = useCreateMemo();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  const create = async (values: MemoValues) => {
    await createMemo.mutateAsync(values);
    guard.allowNavigation();
    navigateWithNotice('/memos', t('notices.created', { title: values.title }));
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Box sx={memoSectionSx}>
        <Typography variant='h5' component='h1' gutterBottom>
          {t('memos.new')}
        </Typography>
        <MemoForm
          submitLabel={t('memoForm.create')}
          onSubmit={create}
          cancelTo='/memos'
          autoFocus
          onDirtyChange={setDirty}
        />
      </Box>
      <UnsavedChangesDialog {...guard.dialog} />
    </Container>
  );
};

export default CreateMemoPage;
