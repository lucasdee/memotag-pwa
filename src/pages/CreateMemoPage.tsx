import { useState, type FC } from 'react';
import { useNavigate } from 'react-router';
import { Container, Paper, Typography } from '@mui/material';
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
  const createMemo = useCreateMemo();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  const create = async (values: MemoValues) => {
    await createMemo.mutateAsync(values);
    const state: NoticeState = { notice: `Created “${values.title}”` };
    guard.allowNavigation();
    navigate('/memos', { state });
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Paper sx={{ p: { xs: 3, sm: 4 } }}>
        <Typography variant='h5' component='h1' gutterBottom>
          New memo
        </Typography>
        <MemoForm
          submitLabel='Create memo'
          onSubmit={create}
          cancelTo='/memos'
          autoFocus
          onDirtyChange={setDirty}
        />
      </Paper>
      <UnsavedChangesDialog blocker={guard.blocker} />
    </Container>
  );
};

export default CreateMemoPage;
