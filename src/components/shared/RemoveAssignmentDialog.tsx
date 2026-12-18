import type { FC } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from '../ConfirmDialog';
import {
  useRemoveAssignment,
  type Assignment,
  type KindTexts,
  type SharedTarget,
} from '../../hooks/useSharing';
import { errorMessage, hasStatus } from '../../api/errors';
import { userLabel } from '../../utils/format';

// Texts that name the kind of item, one flat map each, which i18next-cli can follow.
const NOT_ASSIGNED = {
  memo: 'removeAssignment.notAssigned',
  list: 'removeAssignment.listNotAssigned',
} as const satisfies KindTexts;
const LEAVE_TEXT = {
  memo: 'removeAssignment.leaveText',
  list: 'removeAssignment.listLeaveText',
} as const satisfies KindTexts;

type Props = {
  target: SharedTarget;
  /** The assignment to remove; the dialog is open while this is set. */
  assignment: Assignment | null;
  /** Whether it is the signed-in user's own assignment, i.e. they leave the item. */
  leaving: boolean;
  onClose: () => void;
  onRemoved: (assignment: Assignment) => void;
};

/** Asks before removing someone's assignment to a memo or other shared item, or before leaving it. */
const RemoveAssignmentDialog: FC<Props> = ({ assignment, ...props }) => (
  <ConfirmDialog open={assignment !== null} onClose={props.onClose}>
    {assignment && (
      <RemoveAssignmentConfirm key={assignment.userUuid} assignment={assignment} {...props} />
    )}
  </ConfirmDialog>
);

/** A message for a failed removal. */
const removeErrorMessage = (error: unknown, target: SharedTarget, t: TFunction) =>
  hasStatus(error, 404) ? t(NOT_ASSIGNED[target.kind]) : errorMessage(error);

const RemoveAssignmentConfirm: FC<Props & { assignment: Assignment }> = ({
  target,
  assignment,
  leaving,
  onClose,
  onRemoved,
}) => {
  const remove = useRemoveAssignment();
  const { t } = useTranslation();
  const label = userLabel(assignment);

  return (
    <Confirmation
      title={
        leaving
          ? t('removeAssignment.leaveTitle', { title: target.title })
          : t('removeAssignment.removeTitle', { user: label })
      }
      text={
        leaving
          ? t(LEAVE_TEXT[target.kind])
          : t('removeAssignment.removeText', { user: label, title: target.title })
      }
      error={remove.isError ? removeErrorMessage(remove.error, target, t) : undefined}
      confirmLabel={leaving ? t('assignees.leave') : t('assignees.remove')}
      loading={remove.isPending}
      onConfirm={() =>
        remove.mutate(
          { kind: target.kind, uuid: target.uuid, userUuid: assignment.userUuid, leaving },
          { onSuccess: () => onRemoved(assignment) },
        )
      }
      onCancel={onClose}
    />
  );
};

export default RemoveAssignmentDialog;
