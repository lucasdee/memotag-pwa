import { Fragment, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Alert, Box, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';
import RetryButton from '../RetryButton';
import { errorMessage, hasStatus } from '../../api/errors';
import type { KindTexts, SharedKind } from '../../hooks/useSharing';

// Texts that name the kind of item, one flat map each, which i18next-cli can follow.
const LOADING = { memo: 'memo.loading', list: 'shoppingList.loading' } as const satisfies KindTexts;
const NOT_FOUND = {
  memo: 'memo.notFound',
  list: 'shoppingList.notFound',
} as const satisfies KindTexts;
const LOAD_FAILED = {
  memo: 'memo.loadFailed',
  list: 'shoppingList.loadFailed',
} as const satisfies KindTexts;
const GONE = { memo: 'memo.gone', list: 'shoppingList.gone' } as const satisfies KindTexts;
const REFRESH_FAILED = {
  memo: 'memo.refreshFailed',
  list: 'shoppingList.refreshFailed',
} as const satisfies KindTexts;

type Props<T> = {
  kind: SharedKind;
  /** The item's query, such as `useMemoQuery(memoUuid)`. */
  query: UseQueryResult<T>;
  /** The item's uuid: the content below is keyed with it, so its state starts afresh for another. */
  keyOf: (item: T) => string;
  /**
   * What to show once the item has loaded. `gone` says a refetch found it deleted or no
   * longer shared, while `item` is still how it was.
   */
  children: (item: T, status: { gone: boolean }) => ReactNode;
};

/**
 * Loads a memo or other shared item, showing a spinner meanwhile and why it couldn't if it
 * can't. Once loaded, the item stays on screen even when a later refetch fails: that only adds
 * a warning above it. Replacing the page would unmount an open edit and delete its draft, while
 * the user may still want to save it (after a retry) or at least copy it.
 */
const SharedLoader = <T,>({ kind, query, keyOf, children }: Props<T>) => {
  const { data: item, isPending, isError, error, refetch, isRefetching } = query;
  const { t } = useTranslation();

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label={t(LOADING[kind])} />
      </Box>
    );
  }

  const retry = <RetryButton onRetry={refetch} retrying={isRefetching} />;
  // The API answers 403 for missing items too, so it doesn't reveal which exist.
  const gone = isError && hasStatus(error, 403, 404);

  if (item === undefined) {
    return gone ? (
      <Alert severity='warning'>{t(NOT_FOUND[kind])}</Alert>
    ) : (
      <Alert severity='error' action={retry}>
        {t(LOAD_FAILED[kind], { error: errorMessage(error) })}
      </Alert>
    );
  }

  return (
    <>
      {isError &&
        (gone ? (
          <Alert severity='warning' sx={{ mb: 2 }}>
            {t(GONE[kind])}
          </Alert>
        ) : (
          <Alert severity='warning' action={retry} sx={{ mb: 2 }}>
            {t(REFRESH_FAILED[kind], { error: errorMessage(error) })}
          </Alert>
        ))}
      <Fragment key={keyOf(item)}>{children(item, { gone })}</Fragment>
    </>
  );
};

export default SharedLoader;
