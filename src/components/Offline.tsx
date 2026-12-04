import { type FC } from 'react';
import { Alert, Snackbar } from '@mui/material';

/**
 * Tells the user they are offline, over the page rather than instead of it: the page and
 * any unsaved changes in it stay as they are, and the notice goes away once the connection
 * is back. There is deliberately no reload button, since reloading would discard those
 * changes.
 */
const Offline: FC = () => (
  <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
    <Alert severity='warning' variant='filled' sx={{ width: '100%' }}>
      You’re offline. You can keep working; changes can be saved once you’re back online.
    </Alert>
  </Snackbar>
);

export default Offline;
