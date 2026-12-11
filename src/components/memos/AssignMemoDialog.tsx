import { useState, type FC, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import UserSearchField from './UserSearchField';
import { useAssignMemo } from '../../hooks/useMemos';
import { errorMessage, hasStatus } from '../../api/errors';
import { assignableRoles } from '../../utils/permissions';
import { userLabel } from '../../utils/format';
import type { MemoListItem, Role, UserSummary } from '../../api/types';

type Props = {
  /** The memo to assign, with the signed-in user's role on it; open while set. */
  item: MemoListItem | null;
  onClose: () => void;
  onAssigned: (user: UserSummary, role: Role) => void;
};

/** Gives another user access to a memo, with a role the caller's own role allows. */
const AssignMemoDialog: FC<Props> = ({ item, onClose, onAssigned }) => (
  <Dialog open={item !== null} onClose={onClose} fullWidth maxWidth='sm'>
    {item && (
      <AssignForm key={item.memo.uuid} item={item} onClose={onClose} onAssigned={onAssigned} />
    )}
  </Dialog>
);

/** A message for a failed assignment. */
const assignErrorMessage = (error: unknown, user: UserSummary, t: TFunction) => {
  if (hasStatus(error, 409)) return t('assign.alreadyAssigned', { user: userLabel(user) });
  if (hasStatus(error, 404)) return t('assign.userGone');
  return errorMessage(error);
};

const AssignForm: FC<Props & { item: MemoListItem }> = ({ item, onClose, onAssigned }) => {
  const { t } = useTranslation();
  const roles = assignableRoles(item.role);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [role, setRole] = useState<Role>('USER');
  const [userError, setUserError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const assign = useAssignMemo();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    if (!user) {
      setUserError(t('assign.chooseUser'));
      return;
    }

    assign.mutate(
      { memoUuid: item.memo.uuid, userUuid: user.uuid, role },
      {
        onSuccess: () => onAssigned(user, role),
        onError: (error) => setFormError(assignErrorMessage(error, user, t)),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>{t('assign.title', { title: item.memo.title })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formError && <Alert severity='error'>{formError}</Alert>}
          <UserSearchField
            value={user}
            onChange={(next) => {
              setUser(next);
              setUserError(undefined);
            }}
            error={userError}
            autoFocus
          />
          <TextField
            select
            label={t('assign.role')}
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            helperText={t(`assign.roleDescriptions.${role}`)}
          >
            {roles.map((option) => (
              <MenuItem key={option} value={option}>
                {option}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button type='submit' variant='contained' loading={assign.isPending}>
          {t('common.assign')}
        </Button>
      </DialogActions>
    </form>
  );
};

export default AssignMemoDialog;
