import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import type { MemoListItem } from '../../api/types';
import { canAssign, canDeleteMemo, canEditMemo, isAuthor } from '../../utils/permissions';
import { formatDate } from '../../utils/format';
import AuthorChip from './AuthorChip';
import MarkdownViewer from '../markdown/MarkdownViewer';

type Props = {
  item: MemoListItem;
  /** The signed-in user's uuid, to tell whether they wrote the memo. */
  currentUserUuid: string | undefined;
  onAssign: (item: MemoListItem) => void;
  onDelete: (item: MemoListItem) => void;
};

/** One memo, with who wrote it and the actions the user's role on it allows. */
const MemoCard: FC<Props> = ({ item, currentUserUuid, onAssign, onDelete }) => {
  const { memo, role } = item;
  const titleId = `memo-title-${memo.uuid}`;
  const memoPath = `/memos/${encodeURIComponent(memo.uuid)}`;
  const author = isAuthor(memo, currentUserUuid);
  const editable = canEditMemo(role, author);
  const deletable = canDeleteMemo(role, author);
  const showAssign = canAssign(role);

  return (
    <Card component='article' aria-labelledby={titleId} variant='outlined'>
      <CardContent>
        <Stack direction='row' spacing={1} sx={{ justifyContent: 'space-between', mb: 0.5 }}>
          <Typography id={titleId} variant='h6' component='h2' sx={{ wordBreak: 'break-word' }}>
            <Link component={RouterLink} to={memoPath} color='inherit' underline='hover'>
              {memo.title}
            </Link>
          </Typography>
          <Chip label={`Your role: ${role}`} size='small' sx={{ flexShrink: 0 }} />
        </Stack>
        <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant='body2' color='text.secondary'>
            {formatDate(memo.createdAt)}
          </Typography>
          <AuthorChip memo={memo} currentUserUuid={currentUserUuid} />
        </Stack>
        <Box sx={{ mt: 1.5 }}>
          <MarkdownViewer value={memo.content} maxLines={8} />
        </Box>
        {memo.tags.length > 0 && (
          <Stack
            component='ul'
            aria-label='Tags'
            direction='row'
            sx={{ flexWrap: 'wrap', gap: 1, mt: 2, p: 0, listStyle: 'none' }}
          >
            {memo.tags.map((tag) => (
              <li key={tag}>
                <Chip label={tag} size='small' variant='outlined' />
              </li>
            ))}
          </Stack>
        )}
      </CardContent>
      {(editable || showAssign || deletable) && (
        <CardActions sx={{ px: 2, pb: 2 }}>
          {editable && (
            <Button
              size='small'
              component={RouterLink}
              to={memoPath}
              startIcon={<EditOutlinedIcon />}
            >
              Edit
            </Button>
          )}
          {showAssign && (
            <Button
              size='small'
              startIcon={<PersonAddAlt1OutlinedIcon />}
              onClick={() => onAssign(item)}
            >
              Assign
            </Button>
          )}
          {deletable && (
            <Button
              size='small'
              color='error'
              startIcon={<DeleteOutlinedIcon />}
              onClick={() => onDelete(item)}
            >
              Delete
            </Button>
          )}
        </CardActions>
      )}
    </Card>
  );
};

export default MemoCard;
