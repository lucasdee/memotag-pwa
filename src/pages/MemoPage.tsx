import { useState, type FC } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import { Box, Button, Container, Paper, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import AssignDialog from '../components/shared/AssignDialog';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import MemoActions from '../components/memos/MemoActions';
import Assignees from '../components/shared/Assignees';
import SharedLoader from '../components/shared/SharedLoader';
import SharedMeta from '../components/shared/SharedMeta';
import MemoTags from '../components/memos/MemoTags';
import MarkdownViewer, { MarkdownViewerPreload } from '../components/markdown/MarkdownViewer';
import { useAuth } from '../auth/useAuth';
import { useNavigateWithNotice, useNotice } from '../hooks/useNotice';
import { useMemoQuery } from '../hooks/useMemos';
import { memoTarget } from '../hooks/useSharing';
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
  const query = useMemoQuery(memoUuid);

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <MarkdownViewerPreload />
      <Button component={RouterLink} to='/memos' startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        {t('memo.backToMemos')}
      </Button>
      <SharedLoader kind='memo' query={query} keyOf={(item) => item.memo.uuid}>
        {(item) => <MemoView item={item} />}
      </SharedLoader>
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
        <Typography variant='h5' component='h1' gutterBottom sx={{ wordBreak: 'break-word' }}>
          {memo.title}
        </Typography>
        <SharedMeta item={memo} role={item.role} currentUserUuid={user?.uuid} showModified />
        <Box sx={{ mt: 1.5, mb: 3 }}>
          <MemoActions
            variant='page'
            memo={memo}
            permissions={memoPermissions(item, user?.uuid)}
            onAssign={() => setAssigning(true)}
            onDelete={() => setConfirmingDelete(true)}
          />
        </Box>
        <MarkdownViewer value={memo.content} />
        <MemoTags tags={memo.tags} />
      </Box>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <Assignees
          target={memoTarget(item)}
          onLeft={() => backToList(t('notices.left', { title: memo.title }))}
        />
      </Paper>

      <AssignDialog
        target={assigning ? memoTarget(item) : null}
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
