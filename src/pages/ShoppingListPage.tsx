import { useState, type FC } from 'react';
import { Link as RouterLink, useParams } from 'react-router';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import { useTranslation } from 'react-i18next';
import AssignDialog from '../components/shared/AssignDialog';
import Assignees from '../components/shared/Assignees';
import SharedLoader from '../components/shared/SharedLoader';
import SharedMeta from '../components/shared/SharedMeta';
import DeleteShoppingListDialog from '../components/shoppingLists/DeleteShoppingListDialog';
import ListItems from '../components/shoppingLists/ListItems';
import MemoTags from '../components/memos/MemoTags';
import MarkdownViewer, { MarkdownViewerPreload } from '../components/markdown/MarkdownViewer';
import { useAuth } from '../auth/useAuth';
import { useNavigateWithNotice, useNotice } from '../hooks/useNotice';
import { useShoppingListQuery } from '../hooks/useShoppingLists';
import { listTarget } from '../hooks/useSharing';
import { listPermissions } from '../utils/permissions';
import { listEditPath } from '../utils/paths';
import { userLabel } from '../utils/format';
import type { ShoppingListEntry } from '../api/types';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * One shopping list, for everyone it is shared with, with the actions their role on it allows:
 * its title, description and tags, then its items, then who it is shared with. Refetched every
 * 15 s while open.
 */
const ShoppingListPage: FC = () => {
  const { listUuid = '' } = useParams();
  const { t } = useTranslation();
  // Polled, so changes others make to it show up while it is open, like its items'.
  const query = useShoppingListQuery(listUuid, { polled: true });

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <MarkdownViewerPreload />
      <Button
        component={RouterLink}
        to='/shopping-lists'
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        {t('shoppingList.backToLists')}
      </Button>
      <SharedLoader kind='list' query={query} keyOf={(entry) => entry.list.uuid}>
        {(entry) => <ShoppingListView entry={entry} />}
      </SharedLoader>
    </Container>
  );
};

const ShoppingListView: FC<{ entry: ShoppingListEntry }> = ({ entry }) => {
  const { list, role } = entry;
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigateWithNotice = useNavigateWithNotice();
  const { showNotice, snackbar } = useNotice();
  const [assigning, setAssigning] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { canEdit, canAssign, canDelete } = listPermissions(entry, user?.uuid);

  const backToLists = (notice: string) => navigateWithNotice('/shopping-lists', notice);

  return (
    <>
      <Box sx={memoSectionSx}>
        <Typography variant='h5' component='h1' gutterBottom sx={{ wordBreak: 'break-word' }}>
          {list.title}
        </Typography>
        <SharedMeta item={list} role={role} currentUserUuid={user?.uuid} showModified />
        <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5, mb: 3 }}>
          {canEdit && (
            <Button
              component={RouterLink}
              to={listEditPath(list.uuid)}
              startIcon={<EditOutlinedIcon />}
            >
              {t('common.edit')}
            </Button>
          )}
          {canAssign && (
            <Button startIcon={<PersonAddAlt1OutlinedIcon />} onClick={() => setAssigning(true)}>
              {t('common.assign')}
            </Button>
          )}
          {canDelete && (
            <Button
              color='error'
              startIcon={<DeleteOutlinedIcon />}
              onClick={() => setConfirmingDelete(true)}
            >
              {t('common.delete')}
            </Button>
          )}
        </Stack>
        {list.description && <MarkdownViewer value={list.description} />}
        <MemoTags tags={list.tags} />
      </Box>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <ListItems entry={entry} />
      </Paper>
      <Paper sx={{ p: { xs: 1.5, sm: 4 }, mt: 3 }}>
        <Assignees
          target={listTarget(entry)}
          onLeft={() => backToLists(t('notices.left', { title: list.title }))}
        />
      </Paper>

      <AssignDialog
        target={assigning ? listTarget(entry) : null}
        onClose={() => setAssigning(false)}
        onAssigned={(assignee, assignedRole) => {
          setAssigning(false);
          showNotice(t('notices.assigned', { user: userLabel(assignee), role: assignedRole }));
        }}
      />
      <DeleteShoppingListDialog
        list={confirmingDelete ? list : null}
        onClose={() => setConfirmingDelete(false)}
        onDeleted={(deleted) => backToLists(t('notices.deleted', { title: deleted.title }))}
      />
      {snackbar}
    </>
  );
};

export default ShoppingListPage;
