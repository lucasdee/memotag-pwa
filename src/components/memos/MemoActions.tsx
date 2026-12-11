import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Button, CardActions, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import type { Memo } from '../../api/types';
import type { MemoPermissions } from '../../utils/permissions';
import { memoEditPath } from '../../utils/paths';

type Props = {
  memo: Memo;
  /** What the signed-in user may do with it (see memoPermissions). */
  permissions: MemoPermissions;
  onAssign: () => void;
  onDelete: () => void;
  /** Small buttons in a card's action row, or buttons beside a memo page's title. */
  variant: 'card' | 'page';
};

/** A memo's Edit, Assign and Delete buttons, those the user may use; nothing without any. */
const MemoActions: FC<Props> = ({ memo, permissions, onAssign, onDelete, variant }) => {
  const { t } = useTranslation();
  const { canEdit, canAssign, canDelete } = permissions;
  if (!canEdit && !canAssign && !canDelete) return null;

  const size = variant === 'card' ? 'small' : 'medium';
  const buttons = (
    <>
      {canEdit && (
        <Button
          size={size}
          component={RouterLink}
          to={memoEditPath(memo.uuid)}
          startIcon={<EditOutlinedIcon />}
        >
          {t('common.edit')}
        </Button>
      )}
      {canAssign && (
        <Button size={size} startIcon={<PersonAddAlt1OutlinedIcon />} onClick={onAssign}>
          {t('common.assign')}
        </Button>
      )}
      {canDelete && (
        <Button size={size} color='error' startIcon={<DeleteOutlinedIcon />} onClick={onDelete}>
          {t('common.delete')}
        </Button>
      )}
    </>
  );

  return variant === 'card' ? (
    <CardActions sx={{ px: 2, pb: 2 }}>{buttons}</CardActions>
  ) : (
    <Stack direction='row' spacing={1} sx={{ flexShrink: 0, alignSelf: 'flex-start' }}>
      {buttons}
    </Stack>
  );
};

export default MemoActions;
