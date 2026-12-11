import { useState, type FC } from 'react';
import { useNavigate } from 'react-router';
import { Box, Container, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import MemoForm from '../components/memos/MemoForm';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { useCreateMemo } from '../hooks/useMemos';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import type { MemoValues } from '../utils/validation';
import type { NoticeState } from '../hooks/useNotice';

/**
 * Creates a memo; the user becomes its ADMIN. Returns to the list on success. Asks before
 * leaving once anything has been entered.
 */
const CreateMemoPage: FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const createMemo = useCreateMemo();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  const create = async (values: MemoValues) => {
    await createMemo.mutateAsync(values);
    const state: NoticeState = { notice: t('notices.created', { title: values.title }) };
    guard.allowNavigation();
    navigate('/memos', { state });
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Box sx={{ p: { xs: 1.5, sm: 2 }, mx: { xs: -1, sm: 0 } }}>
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
