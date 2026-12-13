import type { FC } from 'react';
import { Chip, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { MemoListItem } from '../../api/types';
import { formatDate } from '../../utils/format';
import { isAuthor } from '../../utils/permissions';
import AuthorChip from './AuthorChip';

type Props = {
  item: MemoListItem;
  /** The signed-in user's uuid, to tell whether they wrote the memo. */
  currentUserUuid: string | undefined;
};

/** When a memo was written, by whom, and the user's role on it unless they wrote it. */
const MemoMeta: FC<Props> = ({ item: { memo, role }, currentUserUuid }) => {
  const { t } = useTranslation();
  return (
    <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 3 }}>
      <Typography variant='body2' color='text.secondary'>
        {formatDate(memo.createdAt)}
      </Typography>
      <AuthorChip memo={memo} currentUserUuid={currentUserUuid} />
      {!isAuthor(memo, currentUserUuid) && (
        <Chip label={t('memo.yourRole', { role })} size='small' />
      )}
    </Stack>
  );
};

export default MemoMeta;
