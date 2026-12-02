import type { FC } from 'react';
import { Chip, Stack, Typography } from '@mui/material';
import type { MemoListItem } from '../../api/types';
import { formatDate } from '../../utils/format';
import AuthorChip from './AuthorChip';

type Props = {
  item: MemoListItem;
  /** The signed-in user's uuid, to tell whether they wrote the memo. */
  currentUserUuid: string | undefined;
};

/** When a memo was written, by whom, and the user's role on it. */
const MemoMeta: FC<Props> = ({ item: { memo, role }, currentUserUuid }) => (
  <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 3 }}>
    <Typography variant='body2' color='text.secondary'>
      {formatDate(memo.createdAt)}
    </Typography>
    <AuthorChip memo={memo} currentUserUuid={currentUserUuid} />
    <Chip label={`Your role: ${role}`} size='small' />
  </Stack>
);

export default MemoMeta;
