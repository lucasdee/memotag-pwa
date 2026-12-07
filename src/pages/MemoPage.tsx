import { useState, type FC } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import AssignMemoDialog from '../components/memos/AssignMemoDialog';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import MemoAssignees from '../components/memos/MemoAssignees';
import MemoLoader from '../components/memos/MemoLoader';
import MemoMeta from '../components/memos/MemoMeta';
import MemoTags from '../components/memos/MemoTags';
import MarkdownViewer from '../components/markdown/MarkdownViewer';
import { useAuth } from '../auth/useAuth';
import { useNotice, type NoticeState } from '../hooks/useNotice';
import { canAssign, canDeleteMemo, canEditMemo, isAuthor } from '../utils/permissions';
import { userLabel } from '../utils/format';
import { memoEditPath } from '../utils/paths';
import type { MemoListItem } from '../api/types';

/**
 * One memo, read-only and in full, for everyone it is shared with, with the actions their
 * role on it allows. Below it, who the memo is shared with.
 */
const MemoPage: FC = () => {
  const { memoUuid = '' } = useParams();

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button component={RouterLink} to='/memos' startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
        Back to memos
      </Button>
      <MemoLoader memoUuid={memoUuid}>{(item) => <MemoView item={item} />}</MemoLoader>
    </Container>
  );
};

const MemoView: FC<{ item: MemoListItem }> = ({ item }) => {
  const { memo, role } = item;
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showNotice, snackbar } = useNotice();
  const [assigning, setAssigning] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const author = isAuthor(memo, user?.uuid);
  const editable = canEditMemo(role, author);
  const deletable = canDeleteMemo(role, author);
  const assignable = canAssign(role);

  const backToList = (notice: string) => {
    const state: NoticeState = { notice };
    navigate('/memos', { state });
  };

  return (
    <>
      <Box sx={{ p: { xs: 1.5, sm: 2 }, mx: { xs: -1, sm: 0 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between' }}
        >
          <Typography variant='h5' component='h1' gutterBottom sx={{ wordBreak: 'break-word' }}>
            {memo.title}
          </Typography>
          {(editable || assignable || deletable) && (
            <Stack direction='row' spacing={1} sx={{ flexShrink: 0, alignSelf: 'flex-start' }}>
              {editable && (
                <Button
                  component={RouterLink}
                  to={memoEditPath(memo.uuid)}
                  startIcon={<EditOutlinedIcon />}
                >
                  Edit
                </Button>
              )}
              {assignable && (
                <Button
                  startIcon={<PersonAddAlt1OutlinedIcon />}
                  onClick={() => setAssigning(true)}
                >
                  Assign
                </Button>
              )}
              {deletable && (
                <Button
                  color='error'
                  startIcon={<DeleteOutlinedIcon />}
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete
                </Button>
              )}
            </Stack>
          )}
        </Stack>
        <MemoMeta item={item} currentUserUuid={user?.uuid} />
        <MarkdownViewer value={memo.content} />
        <MemoTags tags={memo.tags} />
      </Box>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <MemoAssignees item={item} onLeft={(left) => backToList(`You left “${left.title}”`)} />
      </Paper>

      <AssignMemoDialog
        item={assigning ? item : null}
        onClose={() => setAssigning(false)}
        onAssigned={(assignee, assignedRole) => {
          setAssigning(false);
          showNotice(`Assigned to ${userLabel(assignee)} as ${assignedRole}`);
        }}
      />
      <DeleteMemoDialog
        memo={confirmingDelete ? memo : null}
        onClose={() => setConfirmingDelete(false)}
        onDeleted={(deleted) => backToList(`Deleted “${deleted.title}”`)}
      />
      {snackbar}
    </>
  );
};

export default MemoPage;
