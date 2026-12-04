import { Fragment, type FC, type ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useMemoQuery } from '../../hooks/useMemos';
import { errorMessage, hasStatus } from '../../api/errors';
import type { MemoListItem } from '../../api/types';

type Props = {
  memoUuid: string;
  /**
   * What to show once the memo has loaded. `gone` says a refetch found it deleted or no
   * longer shared, while `item` is still how it was.
   */
  children: (item: MemoListItem, status: { gone: boolean }) => ReactNode;
};

/**
 * Loads a memo, showing a spinner meanwhile and why it couldn't if it can't. Once loaded,
 * the memo stays on screen even when a later refetch fails: that only adds a warning above
 * it. Replacing the page would unmount an open edit and delete its draft, while the user
 * may still want to save it (after a retry) or at least copy it.
 */
const MemoLoader: FC<Props> = ({ memoUuid, children }) => {
  const { data: item, isPending, isError, error, refetch, isRefetching } = useMemoQuery(memoUuid);

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label='Loading memo' />
      </Box>
    );
  }

  const retry = (
    <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
      Retry
    </Button>
  );
  // The API answers 403 for missing memos too, so it doesn't reveal which exist.
  const gone = isError && hasStatus(error, 403, 404);

  if (!item) {
    return gone ? (
      <Alert severity='warning'>This memo doesn’t exist, or you don’t have access to it.</Alert>
    ) : (
      <Alert severity='error' action={retry}>
        Could not load the memo. {errorMessage(error)}
      </Alert>
    );
  }

  return (
    <>
      {isError &&
        (gone ? (
          <Alert severity='warning' sx={{ mb: 2 }}>
            This memo no longer exists, or you no longer have access to it. What you see is how it
            was.
          </Alert>
        ) : (
          <Alert severity='warning' action={retry} sx={{ mb: 2 }}>
            Could not refresh the memo, so this may not be its latest version. {errorMessage(error)}
          </Alert>
        ))}
      {/* Keyed, so state below starts afresh for another memo. */}
      <Fragment key={item.memo.uuid}>{children(item, { gone })}</Fragment>
    </>
  );
};

export default MemoLoader;
