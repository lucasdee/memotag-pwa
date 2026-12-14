import type { FC, ReactNode } from 'react';
import { Chip, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { MemoListItem } from '../../api/types';
import { formatDate } from '../../utils/format';
import { isAuthor } from '../../utils/permissions';
import UserChip from './UserChip';

type Props = {
  item: MemoListItem;
  /** The signed-in user's uuid, to tell whether they wrote or last edited the memo. */
  currentUserUuid: string | undefined;
  /** Whether to show who last edited the memo, which the memo's page does and the list doesn't. */
  showModified?: boolean;
};

/**
 * When a memo was created and by whom, with `showModified` when it was last edited and by
 * whom (once it has been), and the user's role on it unless they wrote it. Side by side on
 * wide screens, one below the other on narrow ones.
 */
const MemoMeta: FC<Props> = ({ item: { memo, role }, currentUserUuid, showModified = false }) => {
  const { t } = useTranslation();
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap', gap: 1 }}
    >
      <MetaLine text={t('memo.created', { date: formatDate(memo.createdAt) })}>
        <UserChip
          uuid={memo.authorUuid}
          username={memo.authorUsername}
          displayName={memo.authorDisplayName}
          currentUserUuid={currentUserUuid}
        />
      </MetaLine>
      {showModified && memo.updatedByUuid && memo.updatedByUsername && (
        <MetaLine text={t('memo.modified', { date: formatDate(memo.updatedAt) })}>
          <UserChip
            uuid={memo.updatedByUuid}
            username={memo.updatedByUsername}
            displayName={memo.updatedByDisplayName}
            currentUserUuid={currentUserUuid}
          />
        </MetaLine>
      )}
      {!isAuthor(memo, currentUserUuid) && (
        <Chip label={t('memo.yourRole', { role })} size='small' />
      )}
    </Stack>
  );
};

/**
 * "Created … by" and its chip, in one element, so the line reads as one sentence. The space
 * keeps the words apart in its text, which flex layout doesn't render.
 */
const MetaLine: FC<{ text: string; children: ReactNode }> = ({ text, children }) => (
  <Typography
    component='div'
    variant='body2'
    color='text.secondary'
    sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, maxWidth: '100%' }}
  >
    {text} {children}
  </Typography>
);

export default MemoMeta;
