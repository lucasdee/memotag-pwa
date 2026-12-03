import type { FC } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';

type Props = {
  open: boolean;
  /** Keep editing, Escape or a click outside the dialog. */
  onKeepEditing: () => void;
  onDiscard: () => void;
  /** The discard button's label, saying what happens next. */
  discardLabel?: string;
};

/**
 * Asks whether to discard unsaved changes: before leaving a page (driven by
 * useUnsavedChangesGuard's `dialog`), or before logging out.
 */
const UnsavedChangesDialog: FC<Props> = ({
  open,
  onKeepEditing,
  onDiscard,
  discardLabel = 'Discard changes',
}) => (
  <Dialog open={open} onClose={onKeepEditing} fullWidth maxWidth='xs'>
    <DialogTitle>Discard unsaved changes?</DialogTitle>
    <DialogContent>
      <DialogContentText>
        Your changes haven’t been saved. If you leave now, they’ll be lost.
      </DialogContentText>
    </DialogContent>
    <DialogActions>
      <Button onClick={onKeepEditing}>Keep editing</Button>
      <Button color='error' variant='contained' onClick={onDiscard}>
        {discardLabel}
      </Button>
    </DialogActions>
  </Dialog>
);

export default UnsavedChangesDialog;
