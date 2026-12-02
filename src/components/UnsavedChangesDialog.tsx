import type { FC } from 'react';
import type { Blocker } from 'react-router';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';

type Props = {
  /** From useUnsavedChangesGuard; the dialog is open while it blocks a navigation. */
  blocker: Blocker;
};

/** Asks whether to discard unsaved changes before leaving a page. */
const UnsavedChangesDialog: FC<Props> = ({ blocker }) => {
  const blocked = blocker.state === 'blocked';
  const stay = () => {
    if (blocker.state === 'blocked') blocker.reset();
  };
  const leave = () => {
    if (blocker.state === 'blocked') blocker.proceed();
  };

  return (
    <Dialog open={blocked} onClose={stay} fullWidth maxWidth='xs'>
      <DialogTitle>Discard unsaved changes?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Your changes haven’t been saved. If you leave now, they’ll be lost.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={stay}>Keep editing</Button>
        <Button color='error' variant='contained' onClick={leave}>
          Discard changes
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UnsavedChangesDialog;
