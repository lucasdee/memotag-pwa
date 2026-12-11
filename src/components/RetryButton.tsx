import type { FC } from 'react';
import { Button } from '@mui/material';
import { useTranslation } from 'react-i18next';

type Props = {
  /** Loads again, such as a query's `refetch`. Called without arguments. */
  onRetry: () => void;
  /** Whether it is loading again. */
  retrying: boolean;
};

/** Retry, as the action of an Alert that says something failed to load. */
const RetryButton: FC<Props> = ({ onRetry, retrying }) => {
  const { t } = useTranslation();
  return (
    <Button color='inherit' size='small' onClick={() => onRetry()} loading={retrying}>
      {t('common.retry')}
    </Button>
  );
};

export default RetryButton;
