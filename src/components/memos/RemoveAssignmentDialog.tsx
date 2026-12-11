import type { FC } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from '../ConfirmDialog';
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
  <ConfirmDialog open={assignment !== null} onClose={props.onClose}>
    {assignment && (
      <RemoveAssignmentConfirm key={assignment.userUuid} assignment={assignment} {...props} />
    )}
  </ConfirmDialog>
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
    <Confirmation
      title={
        leaving
          ? t('removeAssignment.leaveTitle', { title: memo.title })
          : t('removeAssignment.removeTitle', { user: label })
      }
      text={
        leaving
          ? t('removeAssignment.leaveText')
          : t('removeAssignment.removeText', { user: label, title: memo.title })
      }
      error={remove.isError ? removeErrorMessage(remove.error, t) : undefined}
      confirmLabel={leaving ? t('assignees.leave') : t('assignees.remove')}
      loading={remove.isPending}
      onConfirm={() =>
        remove.mutate(
          { memoUuid: memo.uuid, userUuid: assignment.userUuid, leaving },
          { onSuccess: () => onRemoved(assignment) },
        )
      }
      onCancel={onClose}
    />
  );
};

export default RemoveAssignmentDialog;
