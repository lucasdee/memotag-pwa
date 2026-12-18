import { useEffect, useRef, useState, type ComponentProps, type FC } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router';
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
import MemoCard from '../components/memos/MemoCard';
import AssignDialog from '../components/shared/AssignDialog';
import DeleteMemoDialog from '../components/memos/DeleteMemoDialog';
import SharedSearch from '../components/shared/SharedSearch';
import RetryButton from '../components/RetryButton';
import {
  isMemoSearchActive,
  NO_MEMO_SEARCH,
  titleSearch,
  useMemosQuery,
  useTagsQuery,
  type MemoSearch as Search,
} from '../hooks/useMemos';
import { memoTarget } from '../hooks/useSharing';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useAuth } from '../auth/useAuth';
import { useNotice } from '../hooks/useNotice';
import { errorMessage } from '../api/errors';
import { userLabel } from '../utils/format';
import type { MemoListItem } from '../api/types';

const SEARCH_DEBOUNCE_MS = 300;
const TITLE_SUGGESTIONS = 5;

/** The search in the page's URL (`?q=…&tag=a&tag=b&match=any`), so Back and reloads keep it. */
const useSearchInUrl = (): [Search, (search: Search) => void] => {
  const [params, setParams] = useSearchParams();
  const search: Search = {
    q: params.get('q') ?? '',
    tags: params.getAll('tag'),
    match: params.get('match') === 'any' ? 'any' : 'all',
  };
  const setSearch = ({ q, tags, match }: Search) => {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    for (const tag of tags) next.append('tag', tag);
    if (match === 'any') next.set('match', match);
    // flushSync: the router otherwise renders the new address in a transition, which input
    // events keep interrupting, so the fields would still hold the old search at the next
    // keystroke or pick and build on it: picking two tags quickly kept only the second.
    void setParams(next, { replace: true, flushSync: true });
  };
  return [search, setSearch];
};

type MemoSearchProps = Pick<
  ComponentProps<typeof SharedSearch>,
  'value' | 'onChange' | 'titleSuggestions'
>;

/**
 * The memo list's search, with the user's tags and how many memos carry each. The tags are
 * only loaded once the search shows, that is once the user has memos.
 */
const MemoSearch: FC<MemoSearchProps> = (props) => {
  const { data: tags = [] } = useTagsQuery();
  const tagCounts = tags.map(({ name, memoCount }) => ({ name, count: memoCount }));
  return <SharedSearch kind='memo' tagCounts={tagCounts} {...props} />;
};

/**
 * The memos assigned to the signed-in user, newest first, loading more as they scroll down,
 * and searchable by title and tags.
 */
const MemosPage: FC = () => {
  const [search, setSearch] = useSearchInUrl();
  const q = useDebouncedValue(titleSearch(search.q), SEARCH_DEBOUNCE_MS);
  // What the list shows: the title lags behind the field until typing pauses.
  const listed: Search = { ...search, q };
  const {
    data: items,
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
  } = useMemosQuery(listed);
  // From the search the results are for, not the field, or clearing it would flash "No memos".
  const searching = isMemoSearchActive(listed);
  // Not while the previous search's results are still shown, which may hold any memos.
  const noMemosAtAll = items?.length === 0 && !searching && !isPlaceholderData;
  // Only titles that match what is typed now, not what was typed before the pause.
  const titleSuggestions =
    items && q && q === titleSearch(search.q) && !isPlaceholderData
      ? [...new Set(items.map((item) => item.memo.title))].slice(0, TITLE_SUGGESTIONS)
      : [];
  const loadMoreRef = useRef<HTMLButtonElement>(null);
  // Without cancelRefetch: false, a click during a refetch would cancel it and start over.
  const loadMore = () => void fetchNextPage({ cancelRefetch: false });
  const { user } = useAuth();
  const { t } = useTranslation();
  const [assigning, setAssigning] = useState<MemoListItem | null>(null);
  const [deleting, setDeleting] = useState<MemoListItem | null>(null);
  const { showNotice, snackbar } = useNotice();

  // Loads the next page once Load more comes near the viewport. Observing again after each page
  // loads the one after while the button is still in view. After a failed page it waits for
  // Retry, or it would retry in a loop.
  useEffect(() => {
    const button = loadMoreRef.current;
    if (!button || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void fetchNextPage({ cancelRefetch: false });
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant='h4' component='h1'>
          {t('memos.title')}
        </Typography>
        <Button component={RouterLink} to='/memos/new' variant='contained' startIcon={<AddIcon />}>
          {t('memos.new')}
        </Button>
      </Stack>

      {items && !noMemosAtAll && (
        <MemoSearch value={search} onChange={setSearch} titleSuggestions={titleSuggestions} />
      )}

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label={t('memos.loading')} />
        </Box>
      )}

      {isError && !isFetchNextPageError && (
        <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
          {t('memos.loadFailed', { error: errorMessage(error) })}
        </Alert>
      )}

      {items?.length === 0 && searching && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' sx={{ mb: 2 }}>
            {t('memos.search.noMatches')}
          </Typography>
          <Button variant='outlined' onClick={() => setSearch(NO_MEMO_SEARCH)}>
            {t('memos.search.clear')}
          </Button>
        </Paper>
      )}

      {noMemosAtAll && (
        <Paper variant='outlined' sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant='h6' component='p' gutterBottom>
            {t('memos.emptyTitle')}
          </Typography>
          <Typography color='text.secondary' sx={{ mb: 2 }}>
            {t('memos.emptyText')}
          </Typography>
          <Button component={RouterLink} to='/memos/new' variant='outlined'>
            {t('memos.createFirst')}
          </Button>
        </Paper>
      )}

      {items && items.length > 0 && (
        <Stack spacing={2}>
          {items.map((item) => (
            <MemoCard
              key={item.memo.uuid}
              item={item}
              currentUserUuid={user?.uuid}
              onAssign={setAssigning}
              onDelete={setDeleting}
            />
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
            {t('memos.loadMoreFailed', { error: errorMessage(error) })}
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button ref={loadMoreRef} onClick={loadMore} loading={isFetchingNextPage}>
              {t('memos.loadMore')}
            </Button>
          </Box>
        ))}

      <AssignDialog
        target={assigning && memoTarget(assigning)}
        onClose={() => setAssigning(null)}
        onAssigned={(user, role) => {
          setAssigning(null);
          showNotice(t('notices.assigned', { user: userLabel(user), role }));
        }}
      />
      <DeleteMemoDialog
        memo={deleting?.memo ?? null}
        onClose={() => setDeleting(null)}
        onDeleted={(memo) => {
          setDeleting(null);
          showNotice(t('notices.deleted', { title: memo.title }));
        }}
      />
      {snackbar}
    </Container>
  );
};

export default MemosPage;
