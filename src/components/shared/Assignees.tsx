import { useId, useState, type FC } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonRemoveOutlinedIcon from '@mui/icons-material/PersonRemoveOutlined';
import { useTranslation } from 'react-i18next';
import RemoveAssignmentDialog from './RemoveAssignmentDialog';
import RetryButton from '../RetryButton';
import {
  useAssignmentsQuery,
  type Assignment,
  type KindTexts,
  type SharedTarget,
} from '../../hooks/useSharing';
import { useAuth } from '../../auth/useAuth';
import { errorMessage } from '../../api/errors';
import { canRemoveAssignment } from '../../utils/permissions';
import { formatDate, userLabel } from '../../utils/format';

// Texts that name the kind of item, one flat map each, which i18next-cli can follow.
const LOAD_FAILED = {
  memo: 'assignees.loadFailed',
  list: 'assignees.listLoadFailed',
} as const satisfies KindTexts;

type Props = {
  /** The memo or other shared item, with the signed-in user's role on it. */
  target: SharedTarget;
  /** Called after the signed-in user left the item; they no longer have access to it. */
  onLeft: () => void;
};

const assignerLabel = (a: Assignment) =>
  userLabel({ username: a.assignedByUsername, displayName: a.assignedByDisplayName });

/**
 * Who a memo or other shared item is shared with: each assignee with their role, who assigned
 * them and when. Offers Remove on the assignments the user's role allows, and Leave on their own.
 */
const Assignees: FC<Props> = ({ target, onLeft }) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const titleId = useId();
  const { data, isPending, isError, error, refetch, isRefetching } = useAssignmentsQuery(target);
  const [removing, setRemoving] = useState<Assignment | null>(null);
  const [notice, setNotice] = useState<string | undefined>();
  const leaving = removing !== null && removing.userUuid === user?.uuid;

  const assignedText = (a: Assignment) => {
    const date = formatDate(a.assignedAt);
    return a.assignedByUuid === user?.uuid
      ? t('assignees.assignedByYou', { date })
      : t('assignees.assignedBy', { user: assignerLabel(a), date });
  };

  return (
    <Box component='section' aria-labelledby={titleId}>
      <Typography id={titleId} variant='h6' component='h2' gutterBottom>
        {t('assignees.title')}
      </Typography>

      {notice && (
        <Alert severity='success' onClose={() => setNotice(undefined)} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={28} aria-label={t('assignees.loading')} />
        </Box>
      )}

      {isError && (
        <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
          {t(LOAD_FAILED[target.kind], { error: errorMessage(error) })}
        </Alert>
      )}

      {data && (
        <List aria-label={t('assignees.list')} disablePadding>
          {data.map((a) => {
            const label = userLabel(a);
            const self = a.userUuid === user?.uuid;
            const author = a.userUuid === target.authorUuid;
            const removable = canRemoveAssignment({
              assignment: a,
              authorUuid: target.authorUuid,
              userUuid: user?.uuid,
              role: target.role,
            });
            return (
              <ListItem
                key={a.userUuid}
                divider
                sx={{ px: 0, gap: 1 }}
                secondaryAction={
                  removable &&
                  (self ? (
                    <Button size='small' color='error' onClick={() => setRemoving(a)}>
                      {t('assignees.leave')}
                    </Button>
                  ) : (
                    <Tooltip title={t('assignees.remove')}>
                      <IconButton
                        edge='end'
                        color='error'
                        aria-label={t('assignees.removeLabel', { user: label })}
                        onClick={() => setRemoving(a)}
                      >
                        <PersonRemoveOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                  ))
                }
              >
                <ListItemText
                  primary={
                    <Stack
                      direction='row'
                      component='span'
                      sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
                    >
                      <span>{label}</span>
                      <Chip label={a.role} size='small' />
                      {author && (
                        <Chip label={t('assignees.author')} size='small' color='primary' />
                      )}
                      {self && <Chip label={t('assignees.you')} size='small' variant='outlined' />}
                    </Stack>
                  }
                  secondary={author ? undefined : assignedText(a)}
                  sx={{ pr: removable ? 8 : 0, wordBreak: 'break-word' }}
                />
              </ListItem>
            );
          })}
        </List>
      )}

      <RemoveAssignmentDialog
        target={target}
        assignment={removing}
        leaving={leaving}
        onClose={() => setRemoving(null)}
        onRemoved={(removed) => {
          if (removed.userUuid === user?.uuid) {
            // Leaving dropped the item's queries, and the page is about to go. Re-rendering
            // first (e.g. to close the dialog) would make the list fetch its assignees
            // again, which the user may no longer see, so leave the dialog to the page.
            onLeft();
            return;
          }
          setRemoving(null);
          setNotice(t('notices.removed', { user: userLabel(removed) }));
        }}
      />
    </Box>
  );
};

export default Assignees;
