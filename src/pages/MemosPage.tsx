import { useState, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useTranslation } from 'react-i18next';
import MemoCard from '../components/memos/MemoCard';
import AssignMemoDialog from '../components/memos/AssignMemoDialog';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import { useMemosQuery } from '../hooks/useMemos';
import { useAuth } from '../auth/useAuth';
import { useNotice } from '../hooks/useNotice';
import { errorMessage } from '../api/errors';
import { userLabel } from '../utils/format';
import type { MemoListItem } from '../api/types';

/** The memos assigned to the signed-in user, newest first. */
const MemosPage: FC = () => {
  const { data: items, isPending, isError, error, refetch, isRefetching } = useMemosQuery();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [assigning, setAssigning] = useState<MemoListItem | null>(null);
  const [deleting, setDeleting] = useState<MemoListItem | null>(null);
  const { showNotice, snackbar } = useNotice();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant='h4' component='h1'>
          {t('memos.title')}
        </Typography>
        <Button component={RouterLink} to='/memos/new' variant='contained' startIcon={<AddIcon />}>
          {t('memos.new')}
        </Button>
      </Stack>

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label={t('memos.loading')} />
        </Box>
      )}

      {isError && (
        <Alert
          severity='error'
          action={
            <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('memos.loadFailed', { error: errorMessage(error) })}
        </Alert>
      )}

      {items?.length === 0 && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' gutterBottom>
            {t('memos.emptyTitle')}
          </Typography>
          <Typography color='text.secondary' sx={{ mb: 2 }}>
            {t('memos.emptyText')}
          </Typography>
          <Button component={RouterLink} to='/memos/new' variant='outlined'>
            {t('memos.createFirst')}
          </Button>
        </Paper>
      )}

      {items && items.length > 0 && (
        <Stack spacing={2}>
          {items.map((item) => (
            <MemoCard
              key={item.memo.uuid}
              item={item}
              currentUserUuid={user?.uuid}
              onAssign={setAssigning}
              onDelete={setDeleting}
            />
          ))}
        </Stack>
      )}

      <AssignMemoDialog
        item={assigning}
        onClose={() => setAssigning(null)}
        onAssigned={(user, role) => {
          setAssigning(null);
          showNotice(t('notices.assigned', { user: userLabel(user), role }));
        }}
      />
      <DeleteMemoDialog
        memo={deleting?.memo ?? null}
        onClose={() => setDeleting(null)}
        onDeleted={(memo) => {
          setDeleting(null);
          showNotice(t('notices.deleted', { title: memo.title }));
        }}
      />
      {snackbar}
    </Container>
  );
};

export default MemosPage;
