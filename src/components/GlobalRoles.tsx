import { useId, useState, type FC } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from './ConfirmDialog';
import RetryButton from './RetryButton';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/errors';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { USER_ROLES_LIMIT, useSetUserRole, useUserRolesQuery } from '../hooks/useGlobalRoles';
import { USER_SEARCH_DEBOUNCE_MS } from '../hooks/useUserSearch';
import { userLabel } from '../utils/format';
import type { Role, UserWithRole } from '../api/types';

const ROLES: Role[] = ['USER', 'MOD', 'ADMIN'];

/**
 * The Roles section of Settings > System, for admins: the users whose global role is above
 * USER, or anyone a search finds, each with a picker labelled with their name that gives them
 * another role. Changing your own role asks first, as only another admin can give it back.
 */
const GlobalRoles: FC = () => {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const titleId = useId();
  const [search, setSearch] = useState('');
  // The API takes at most 64 characters, as in the user search.
  const searched = useDebouncedValue(search.trim().slice(0, 64), USER_SEARCH_DEBOUNCE_MS);
  const { data, isPending, isError, error, refetch, isRefetching } = useUserRolesQuery(searched);
  const setRole = useSetUserRole();
  // The role just picked, shown until it is saved or fails, so the picker doesn't jump back.
  const [choice, setChoice] = useState<{ userUuid: string; role: Role }>();
  // The role picked for yourself, while the dialog asks whether to give up ADMIN.
  const [ownRole, setOwnRole] = useState<Role>();

  const save = (userUuid: string, role: Role) => {
    setChoice({ userUuid, role });
    setRole.mutate({ userUuid, role }, { onSettled: () => setChoice(undefined) });
  };

  const pick = (target: UserWithRole, role: Role) => {
    if (role === target.role) return;
    if (target.uuid === me?.uuid) setOwnRole(role);
    else save(target.uuid, role);
  };

  let list;
  if (isPending) {
    list = (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress aria-label={t('globalRoles.loading')} />
      </Box>
    );
  } else if (isError) {
    list = (
      <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
        {t('globalRoles.loadFailed', { error: errorMessage(error) })}
      </Alert>
    );
  } else if (data.length === 0) {
    list = <Typography color='text.secondary'>{t('userSearch.noUsers')}</Typography>;
  } else {
    list = (
      <Stack spacing={2}>
        {data.slice(0, USER_ROLES_LIMIT).map((user) => (
          <TextField
            key={user.uuid}
            select
            label={
              user.uuid === me?.uuid
                ? t('globalRoles.yourself', { user: userLabel(user) })
                : userLabel(user)
            }
            value={choice?.userUuid === user.uuid ? choice.role : user.role}
            onChange={(event) => pick(user, event.target.value as Role)}
            disabled={setRole.isPending}
          >
            {ROLES.map((role) => (
              <MenuItem key={role} value={role}>
                {role}
              </MenuItem>
            ))}
          </TextField>
        ))}
        {data.length > USER_ROLES_LIMIT && (
          <Typography variant='caption' color='text.secondary'>
            {t('globalRoles.more', { limit: USER_ROLES_LIMIT })}
          </Typography>
        )}
      </Stack>
    );
  }

  return (
    <Stack component='section' aria-labelledby={titleId} spacing={2}>
      <Typography id={titleId} variant='h6' component='h2'>
        {t('globalRoles.title')}
      </Typography>
      <Typography variant='body2' color='text.secondary'>
        {t('globalRoles.intro')}
      </Typography>
      {setRole.isError && (
        <Alert severity='error'>
          {t('globalRoles.saveFailed', { error: errorMessage(setRole.error) })}
        </Alert>
      )}
      <TextField
        type='search'
        label={t('globalRoles.search')}
        helperText={t('globalRoles.searchHelp')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {list}
      <ConfirmDialog open={ownRole !== undefined} onClose={() => setOwnRole(undefined)}>
        {ownRole && me && (
          <Confirmation
            title={t('globalRoles.confirmTitle', { role: ownRole })}
            text={t('globalRoles.confirmText')}
            confirmLabel={t('globalRoles.confirm')}
            onConfirm={() => {
              setOwnRole(undefined);
              save(me.uuid, ownRole);
            }}
            onCancel={() => setOwnRole(undefined)}
          />
        )}
      </ConfirmDialog>
    </Stack>
  );
};

export default GlobalRoles;
