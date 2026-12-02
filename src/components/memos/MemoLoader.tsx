import { Fragment, type FC, type ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { useMemoQuery } from '../../hooks/useMemos';
import { errorMessage, hasStatus } from '../../api/errors';
import type { MemoListItem } from '../../api/types';

type Props = {
  memoUuid: string;
  /** What to show once the memo has loaded. */
  children: (item: MemoListItem) => ReactNode;
};

/** Loads a memo, showing a spinner meanwhile and why it couldn't if it can't. */
const MemoLoader: FC<Props> = ({ memoUuid, children }) => {
  const { data: item, isPending, isError, error, refetch, isRefetching } = useMemoQuery(memoUuid);

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress aria-label='Loading memo' />
      </Box>
    );
  }

  if (isError) {
    // The API answers 403 for missing memos too, so it doesn't reveal which exist.
    return hasStatus(error, 403, 404) ? (
      <Alert severity='warning'>This memo doesn’t exist, or you don’t have access to it.</Alert>
    ) : (
      <Alert
        severity='error'
        action={
          <Button color='inherit' size='small' onClick={() => refetch()} loading={isRefetching}>
            Retry
          </Button>
        }
      >
        Could not load the memo. {errorMessage(error)}
      </Alert>
    );
  }

  // Keyed, so state below starts afresh for another memo.
  return <Fragment key={item.memo.uuid}>{children(item)}</Fragment>;
};

export default MemoLoader;
