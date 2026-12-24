import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Button, CardActions, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import type { Memo } from '../../api/types';
import type { MemoPermissions } from '../../utils/permissions';
import { memoEditPath } from '../../utils/paths';
import type { CopyState } from '../../utils/memoDrafts';
import { copyTitle } from '../../utils/validation';
import DownloadButton from '../shared/DownloadButton';

type Props = {
  memo: Memo;
  /** What the signed-in user may do with it (see memoPermissions). */
  permissions: MemoPermissions;
  onAssign: () => void;
  onDelete: () => void;
  /** Small buttons in a card's action row, or a row of buttons under a memo page's details. */
  variant: 'card' | 'page';
};

/**
 * A memo's Edit, Assign and Delete buttons, those the user may use, and Make a copy, which
 * everyone the memo is shared with may use: it opens a new memo with its values, titled as a
 * copy. So may they Download, which only the memo's page has.
 */
const MemoActions: FC<Props> = ({ memo, permissions, onAssign, onDelete, variant }) => {
  const { t } = useTranslation();
  const { canEdit, canAssign, canDelete } = permissions;
  const copyState: CopyState = {
    copyOf: { title: copyTitle(memo.title), content: memo.content, tags: memo.tags },
  };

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
      <Button
        size={size}
        component={RouterLink}
        to='/memos/new'
        state={copyState}
        startIcon={<ContentCopyOutlinedIcon />}
      >
        {t('memo.makeCopy')}
      </Button>
      {variant === 'page' && (
        <DownloadButton title={memo.title} tags={memo.tags} body={() => memo.content} />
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

  // Wrapped onto more lines on a phone, which is too narrow for all the buttons in a row.
  return variant === 'card' ? (
    <CardActions disableSpacing sx={{ px: 2, pb: 2, flexWrap: 'wrap', gap: 1 }}>
      {buttons}
    </CardActions>
  ) : (
    <Stack direction='row' spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      {buttons}
    </Stack>
  );
};

export default MemoActions;
