import type { FC } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
} from '@mui/material';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useRemoveAssignment } from '../../hooks/useMemos';
import { errorMessage, hasStatus } from '../../api/errors';
import { userLabel } from '../../utils/format';
import type { Memo, MemoAssignment } from '../../api/types';

type Props = {
  memo: Memo;
  /** The assignment to remove; the dialog is open while this is set. */
  assignment: MemoAssignment | null;
  /** Whether it is the signed-in user's own assignment, i.e. they leave the memo. */
  leaving: boolean;
  onClose: () => void;
  onRemoved: (assignment: MemoAssignment) => void;
};

/** Asks before removing someone's assignment to a memo, or before leaving it. */
const RemoveAssignmentDialog: FC<Props> = ({ assignment, ...props }) => (
  <Dialog open={assignment !== null} onClose={props.onClose} fullWidth maxWidth='xs'>
    {assignment && (
      <RemoveAssignmentConfirm key={assignment.userUuid} assignment={assignment} {...props} />
    )}
  </Dialog>
);

/** A message for a failed removal. */
const removeErrorMessage = (error: unknown, t: TFunction) =>
  hasStatus(error, 404) ? t('removeAssignment.notAssigned') : errorMessage(error);

const RemoveAssignmentConfirm: FC<Props & { assignment: MemoAssignment }> = ({
  memo,
  assignment,
  leaving,
  onClose,
  onRemoved,
}) => {
  const remove = useRemoveAssignment();
  const { t } = useTranslation();
  const label = userLabel({
    uuid: assignment.userUuid,
    username: assignment.username,
    displayName: assignment.displayName,
  });

  return (
    <>
      <DialogTitle>
        {leaving
          ? t('removeAssignment.leaveTitle', { title: memo.title })
          : t('removeAssignment.removeTitle', { user: label })}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {remove.isError && <Alert severity='error'>{removeErrorMessage(remove.error, t)}</Alert>}
          <DialogContentText>
            {leaving
              ? t('removeAssignment.leaveText')
              : t('removeAssignment.removeText', { user: label, title: memo.title })}
          </DialogContentText>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          color='error'
          variant='contained'
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(
              { memoUuid: memo.uuid, userUuid: assignment.userUuid, leaving },
              { onSuccess: () => onRemoved(assignment) },
            )
          }
        >
          {leaving ? t('assignees.leave') : t('assignees.remove')}
        </Button>
      </DialogActions>
    </>
  );
};

export default RemoveAssignmentDialog;
