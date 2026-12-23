import { useId, type FC } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import StickyNote2Icon from '@mui/icons-material/StickyNote2';
import { useTranslation } from 'react-i18next';
import RetryButton from '../components/RetryButton';
import { useAuth } from '../auth/useAuth';
import { useOverviewQuery } from '../hooks/useOverview';
import { errorMessage } from '../api/errors';
import { formatDate } from '../utils/format';
import { listPath, memoPath } from '../utils/paths';
import type { ShoppingListSummary } from '../api/types';

/**
 * Where signing in lands, unless another page was asked for: how many memos and shopping lists
 * the user has, buttons to create either, and the ones that changed last. Only rendered inside
 * RequireAuth, so `user` is set.
 */
const WelcomePage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { data: overview, isPending, isError, error, refetch, isRefetching } = useOverviewQuery();

  if (!user) return null;

  // Not its date: that follows the list itself, while the order also follows its items.
  const progress = ({ itemCount, checkedCount, completed }: ShoppingListSummary) => {
    if (completed) return t('shoppingLists.completed');
    if (itemCount === 0) return undefined;
    return t('shoppingLists.progress', { checked: checkedCount, total: itemCount });
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack sx={{ alignItems: 'center', textAlign: 'center', gap: 2, mb: 4 }}>
        {/* The icon, not the wordmark, whose yellow letters are hardly visible on a light page. */}
        <Box component='img' src='/logo512.png' alt='' sx={{ width: 128, height: 128 }} />
        <Typography variant='h4' component='h1' sx={{ maxWidth: '100%', wordBreak: 'break-word' }}>
          {t('welcome.title', { name: user.displayName || user.username })}
        </Typography>
        {/* As high as the chips from the start, so the buttons below don't move under a finger. */}
        <Stack
          direction='row'
          sx={{ minHeight: 48, gap: 2, my: 2, flexWrap: 'wrap', justifyContent: 'center' }}
        >
          {overview && (
            <>
              <Chip
                icon={<StickyNote2Icon />}
                label={t('welcome.memoCount', { count: overview.memoCount })}
                sx={{ py: 3, px: { xs: 1, sm: 2 } }}
              />
              <Chip
                icon={<ShoppingCartIcon />}
                label={t('welcome.listCount', { count: overview.shoppingListCount })}
                sx={{ py: 3, px: { xs: 1, sm: 2 } }}
              />
            </>
          )}
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ gap: 2, width: { xs: '100%', sm: 'auto' }, my: 2 }}
        >
          <Button
            component={RouterLink}
            to='/memos/new'
            variant='contained'
            size='large'
            startIcon={<AddIcon />}
          >
            {t('welcome.createMemo')}
          </Button>
          <Button
            component={RouterLink}
            to='/shopping-lists/new'
            variant='contained'
            size='large'
            startIcon={<AddIcon />}
          >
            {t('welcome.createList')}
          </Button>
        </Stack>
      </Stack>

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label={t('common.loading')} />
        </Box>
      )}

      {isError && (
        <Alert
          severity='error'
          sx={{ mb: 3 }}
          action={<RetryButton onRetry={refetch} retrying={isRefetching} />}
        >
          {t('welcome.loadFailed', { error: errorMessage(error) })}
        </Alert>
      )}

      {overview && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
            alignItems: 'start',
            gap: 3,
          }}
        >
          <RecentItems
            title={t('welcome.recentMemos')}
            items={overview.recentMemos.map(({ uuid, title, updatedAt }) => ({
              title,
              path: memoPath(uuid),
              detail: t('welcome.lastChange', { date: formatDate(updatedAt) }),
            }))}
            emptyText={t('memos.emptyTitle')}
            allPath='/memos'
            allLabel={t('welcome.allMemos')}
          />
          <RecentItems
            title={t('welcome.recentLists')}
            items={overview.recentShoppingLists.map((list) => ({
              title: list.title,
              path: listPath(list.uuid),
              detail: progress(list),
            }))}
            emptyText={t('shoppingLists.emptyTitle')}
            allPath='/shopping-lists'
            allLabel={t('welcome.allLists')}
          />
        </Box>
      )}
    </Container>
  );
};

type RecentItemsProps = {
  title: string;
  items: { title: string; path: string; detail?: string }[];
  /** Shown instead of the items when there are none. */
  emptyText: string;
  allPath: string;
  allLabel: string;
};

/** The memos or shopping lists that changed last, each a link to it, and a link to all of them. */
const RecentItems: FC<RecentItemsProps> = ({ title, items, emptyText, allPath, allLabel }) => {
  const titleId = useId();
  return (
    <Paper component='section' variant='outlined' aria-labelledby={titleId} sx={{ p: 2 }}>
      <Typography id={titleId} variant='h6' component='h2' sx={{ px: 2 }}>
        {title}
      </Typography>
      {items.length === 0 ? (
        <Typography color='text.secondary' sx={{ px: 2, py: 1 }}>
          {emptyText}
        </Typography>
      ) : (
        <>
          <List>
            {items.map((item) => (
              <ListItem key={item.path} disablePadding>
                <ListItemButton component={RouterLink} to={item.path}>
                  <ListItemText
                    primary={item.title}
                    secondary={item.detail}
                    sx={{ wordBreak: 'break-word' }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
          <Button component={RouterLink} to={allPath} sx={{ mx: 1 }}>
            {allLabel}
          </Button>
        </>
      )}
    </Paper>
  );
};

export default WelcomePage;
