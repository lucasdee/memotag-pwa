import { useState, type FC } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import AssignMemoDialog from '../components/memos/AssignMemoDialog';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import MemoActions from '../components/memos/MemoActions';
import MemoAssignees from '../components/memos/MemoAssignees';
import MemoLoader from '../components/memos/MemoLoader';
import MemoMeta from '../components/memos/MemoMeta';
import MemoTags from '../components/memos/MemoTags';
import MarkdownViewer from '../components/markdown/MarkdownViewer';
import { useAuth } from '../auth/useAuth';
import { useNavigateWithNotice, useNotice } from '../hooks/useNotice';
import { memoPermissions } from '../utils/permissions';
import { userLabel } from '../utils/format';
import type { MemoListItem } from '../api/types';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * One memo, read-only and in full, for everyone it is shared with, with the actions their
 * role on it allows. Below it, who the memo is shared with.
 */
const MemoPage: FC = () => {
  const { memoUuid = '' } = useParams();
  const { t } = useTranslation();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button component={RouterLink} to='/memos' startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        {t('memo.backToMemos')}
      </Button>
      <MemoLoader memoUuid={memoUuid}>{(item) => <MemoView item={item} />}</MemoLoader>
    </Container>
  );
};

const MemoView: FC<{ item: MemoListItem }> = ({ item }) => {
  const { memo } = item;
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigateWithNotice = useNavigateWithNotice();
  const { showNotice, snackbar } = useNotice();
  const [assigning, setAssigning] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const backToList = (notice: string) => navigateWithNotice('/memos', notice);

  return (
    <>
      <Box sx={memoSectionSx}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between' }}
        >
          <Typography variant='h5' component='h1' gutterBottom sx={{ wordBreak: 'break-word' }}>
            {memo.title}
          </Typography>
          <MemoActions
            variant='page'
            memo={memo}
            permissions={memoPermissions(item, user?.uuid)}
            onAssign={() => setAssigning(true)}
            onDelete={() => setConfirmingDelete(true)}
          />
        </Stack>
        <Box sx={{ mb: 3 }}>
          <MemoMeta item={item} currentUserUuid={user?.uuid} />
        </Box>
        <MarkdownViewer value={memo.content} />
        <MemoTags tags={memo.tags} />
      </Box>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <MemoAssignees
          item={item}
          onLeft={(left) => backToList(t('notices.left', { title: left.title }))}
        />
      </Paper>

      <AssignMemoDialog
        item={assigning ? item : null}
        onClose={() => setAssigning(false)}
        onAssigned={(assignee, assignedRole) => {
          setAssigning(false);
          showNotice(t('notices.assigned', { user: userLabel(assignee), role: assignedRole }));
        }}
      />
      <DeleteMemoDialog
        memo={confirmingDelete ? memo : null}
        onClose={() => setConfirmingDelete(false)}
        onDeleted={(deleted) => backToList(t('notices.deleted', { title: deleted.title }))}
      />
      {snackbar}
    </>
  );
};

export default MemoPage;
