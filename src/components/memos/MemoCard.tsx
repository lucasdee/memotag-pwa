import { useState, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Card, CardContent, Chip, Link, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { MemoListItem } from '../../api/types';
import { memoPermissions } from '../../utils/permissions';
import { formatDate } from '../../utils/format';
import { memoPath } from '../../utils/paths';
import AuthorChip from './AuthorChip';
import MemoActions from './MemoActions';
import MemoTags from './MemoTags';
import MarkdownViewer from '../markdown/MarkdownViewer';

type Props = {
  item: MemoListItem;
  /** The signed-in user's uuid, to tell whether they wrote the memo. */
  currentUserUuid: string | undefined;
  onAssign: (item: MemoListItem) => void;
  onDelete: (item: MemoListItem) => void;
};

/**
 * One memo, with who wrote it, the start of its content and the actions the user's role
 * on it allows. Its title, and "Read more" when the content is cut off, open the memo.
 */
const MemoCard: FC<Props> = ({ item, currentUserUuid, onAssign, onDelete }) => {
  const { memo, role } = item;
  const { t } = useTranslation();
  const titleId = `memo-title-${memo.uuid}`;
  const viewPath = memoPath(memo.uuid);
  const [clamped, setClamped] = useState(false);

  return (
    <Card component='article' aria-labelledby={titleId} variant='outlined'>
      <CardContent>
        <Stack direction='row' spacing={1} sx={{ justifyContent: 'space-between', mb: 0.5 }}>
          <Typography id={titleId} variant='h6' component='h2' sx={{ wordBreak: 'break-word' }}>
            <Link component={RouterLink} to={viewPath} color='inherit' underline='hover'>
              {memo.title}
            </Link>
          </Typography>
          <Chip label={t('memo.yourRole', { role })} size='small' sx={{ flexShrink: 0 }} />
        </Stack>
        <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant='body2' color='text.secondary'>
            {formatDate(memo.createdAt)}
          </Typography>
          <AuthorChip memo={memo} currentUserUuid={currentUserUuid} />
        </Stack>
        <Box sx={{ mt: 1.5 }}>
          <MarkdownViewer value={memo.content} maxLines={8} onOverflowChange={setClamped} />
        </Box>
        {clamped && (
          <Link
            component={RouterLink}
            to={viewPath}
            variant='body2'
            aria-label={t('memo.readMoreLabel', { title: memo.title })}
            sx={{ display: 'inline-block', mt: 1 }}
          >
            {t('memo.readMore')}
          </Link>
        )}
        <MemoTags tags={memo.tags} />
      </CardContent>
      <MemoActions
        variant='card'
        memo={memo}
        permissions={memoPermissions(item, currentUserUuid)}
        onAssign={() => onAssign(item)}
        onDelete={() => onDelete(item)}
      />
    </Card>
  );
};

export default MemoCard;
