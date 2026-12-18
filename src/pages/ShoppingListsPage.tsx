import type { ComponentProps, FC } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useTranslation } from 'react-i18next';
import ShoppingListCard from '../components/shoppingLists/ShoppingListCard';
import SharedSearch from '../components/shared/SharedSearch';
import RetryButton from '../components/RetryButton';
import { isMemoSearchActive, NO_MEMO_SEARCH, titleSearch } from '../hooks/useMemos';
import { useListTagsQuery, useShoppingListsQuery } from '../hooks/useShoppingLists';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useSearchInUrl } from '../hooks/useSearchInUrl';
import { useNotice } from '../hooks/useNotice';
import { useAuth } from '../auth/useAuth';
import { errorMessage } from '../api/errors';
import { foldText } from '../utils/format';

const SEARCH_DEBOUNCE_MS = 300;
const TITLE_SUGGESTIONS = 5;

/** The lists' search, with the user's tags and how many lists carry each, once lists exist. */
const ListSearch: FC<
  Pick<ComponentProps<typeof SharedSearch>, 'value' | 'onChange' | 'titleSuggestions'>
> = (props) => {
  const { data: tags = [] } = useListTagsQuery();
  const tagCounts = tags.map(({ name, listCount }) => ({ name, count: listCount }));
  return <SharedSearch kind='list' tagCounts={tagCounts} {...props} />;
};

/**
 * The shopping lists assigned to the signed-in user, newest first, a page at a time, searchable
 * by title and item names and by tags, like the memo list (MemosPage). The search is kept in
 * the address, so Back and reloads keep it.
 */
const ShoppingListsPage: FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Shows a message passed with the navigation here, e.g. after deleting or leaving a list.
  const { snackbar } = useNotice();
  const [search, setSearch] = useSearchInUrl();
  const q = useDebouncedValue(titleSearch(search.q), SEARCH_DEBOUNCE_MS);
  // What the list shows: the title lags behind the field until typing pauses.
  const listed = { ...search, q };
  const {
    data: entries,
    isPending,
    isError,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isPlaceholderData,
  } = useShoppingListsQuery(listed);
  // From the search the results are for, not the field, like the memo list.
  const searching = isMemoSearchActive(listed);
  const noListsAtAll = entries?.length === 0 && !searching && !isPlaceholderData;
  // Only titles that contain the search: a list found by an item's name isn't a title match.
  const titleSuggestions =
    entries && q && q === titleSearch(search.q) && !isPlaceholderData
      ? [...new Set(entries.map(({ list }) => list.title))]
          .filter((title) => foldText(title).includes(foldText(q)))
          .slice(0, TITLE_SUGGESTIONS)
      : [];
  // Without cancelRefetch: false, a click during a refetch would cancel it and start over.
  const loadMore = () => void fetchNextPage({ cancelRefetch: false });

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack
        direction='row'
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 3,
        }}
      >
        <Typography variant='h4' component='h1'>
          {t('shoppingLists.title')}
        </Typography>
        <Stack direction='row' spacing={1}>
          <Button component={RouterLink} to='/shopping-lists/products'>
            {t('myProducts.title')}
          </Button>
          <Button
            component={RouterLink}
            to='/shopping-lists/new'
            variant='contained'
            startIcon={<AddIcon />}
          >
            {t('shoppingLists.new')}
          </Button>
        </Stack>
      </Stack>

      {entries && !noListsAtAll && (
        <ListSearch value={search} onChange={setSearch} titleSuggestions={titleSuggestions} />
      )}

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label={t('shoppingLists.loading')} />
        </Box>
      )}

      {isError && !isFetchNextPageError && (
        <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
          {t('shoppingLists.loadFailed', { error: errorMessage(error) })}
        </Alert>
      )}

      {entries?.length === 0 && searching && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' sx={{ mb: 2 }}>
            {t('shoppingLists.search.noMatches')}
          </Typography>
          <Button variant='outlined' onClick={() => setSearch(NO_MEMO_SEARCH)}>
            {t('memos.search.clear')}
          </Button>
        </Paper>
      )}

      {noListsAtAll && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' gutterBottom>
            {t('shoppingLists.emptyTitle')}
          </Typography>
          <Typography color='text.secondary' sx={{ mb: 2 }}>
            {t('shoppingLists.emptyText')}
          </Typography>
          <Button component={RouterLink} to='/shopping-lists/new' variant='outlined'>
            {t('shoppingLists.createFirst')}
          </Button>
        </Paper>
      )}

      {entries && entries.length > 0 && (
        <Stack spacing={2}>
          {entries.map((entry) => (
            <ShoppingListCard key={entry.list.uuid} entry={entry} currentUserUuid={user?.uuid} />
          ))}
        </Stack>
      )}

      {hasNextPage &&
        (isFetchNextPageError ? (
          <Alert
            severity='error'
            sx={{ mt: 2 }}
            action={<RetryButton onRetry={loadMore} retrying={isFetchingNextPage} />}
          >
            {t('shoppingLists.loadMoreFailed', { error: errorMessage(error) })}
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button onClick={loadMore} loading={isFetchingNextPage}>
              {t('memos.loadMore')}
            </Button>
          </Box>
        ))}
      {snackbar}
    </Container>
  );
};

export default ShoppingListsPage;
