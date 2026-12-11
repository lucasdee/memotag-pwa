import { type FC } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { useTranslation } from 'react-i18next';

/**
 * Tells the user they are offline, over the page rather than instead of it: the page and
 * any unsaved changes in it stay as they are, and the notice goes away once the connection
 * is back. There is deliberately no reload button, since reloading would discard those
 * changes.
 */
const Offline: FC = () => {
  const { t } = useTranslation();
  return (
    <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity='warning' variant='filled' sx={{ width: '100%' }}>
        {t('app.offline')}
      </Alert>
    </Snackbar>
  );
};

export default Offline;
