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
import {
  useAssign,
  type KindTexts,
  type SharedKind,
  type SharedTarget,
} from '../../hooks/useSharing';
import { errorMessage, hasStatus } from '../../api/errors';
import { assignableRoles } from '../../utils/permissions';
import { userLabel } from '../../utils/format';
import type { Role, UserSummary } from '../../api/types';

// Texts that name the kind of item, one flat map each, which i18next-cli can follow. The role
// descriptions are kept for i18next-cli by a pattern in i18next.config.ts instead.
const ALREADY_ASSIGNED = {
  memo: 'assign.alreadyAssigned',
  list: 'assign.listAlreadyAssigned',
} as const satisfies KindTexts;
const ROLE_DESCRIPTIONS = {
  memo: {
    USER: 'assign.roleDescriptions.USER',
    MOD: 'assign.roleDescriptions.MOD',
    ADMIN: 'assign.roleDescriptions.ADMIN',
  },
  list: {
    USER: 'assign.listRoleDescriptions.USER',
    MOD: 'assign.listRoleDescriptions.MOD',
    ADMIN: 'assign.listRoleDescriptions.ADMIN',
  },
} as const satisfies Record<SharedKind, Record<Role, string>>;

type Props = {
  /** The memo or other shared item to assign, with the signed-in user's role on it; open while set. */
  target: SharedTarget | null;
  onClose: () => void;
  onAssigned: (user: UserSummary, role: Role) => void;
};

/** Gives another user access to a shared item, with a role the caller's own role allows. */
const AssignDialog: FC<Props> = ({ target, onClose, onAssigned }) => (
  <Dialog open={target !== null} onClose={onClose} fullWidth maxWidth='sm'>
    {target && (
      <AssignForm key={target.uuid} target={target} onClose={onClose} onAssigned={onAssigned} />
    )}
  </Dialog>
);

/** A message for a failed assignment. */
const assignErrorMessage = (
  error: unknown,
  user: UserSummary,
  target: SharedTarget,
  t: TFunction,
) => {
  if (hasStatus(error, 409)) {
    return t(ALREADY_ASSIGNED[target.kind], { user: userLabel(user) });
  }
  if (hasStatus(error, 404)) return t('assign.userGone');
  return errorMessage(error);
};

const AssignForm: FC<Props & { target: SharedTarget }> = ({ target, onClose, onAssigned }) => {
  const { t } = useTranslation();
  const roles = assignableRoles(target.role);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [role, setRole] = useState<Role>('USER');
  const [userError, setUserError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const assign = useAssign();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    if (!user) {
      setUserError(t('assign.chooseUser'));
      return;
    }

    assign.mutate(
      { kind: target.kind, uuid: target.uuid, userUuid: user.uuid, role },
      {
        onSuccess: () => onAssigned(user, role),
        onError: (error) => setFormError(assignErrorMessage(error, user, target, t)),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>{t('assign.title', { title: target.title })}</DialogTitle>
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
            helperText={t(ROLE_DESCRIPTIONS[target.kind][role])}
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

export default AssignDialog;
