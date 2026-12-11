import type { FC } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { useTranslation } from 'react-i18next';

type Props = {
  open: boolean;
  /** Keep editing, Escape or a click outside the dialog. */
  onKeepEditing: () => void;
  onDiscard: () => void;
  /** The discard button's label, saying what happens next; "Discard changes" by default. */
  discardLabel?: string;
};

/**
 * Asks whether to discard unsaved changes: before leaving a page (driven by
 * useUnsavedChangesGuard's `dialog`), or before logging out.
 */
const UnsavedChangesDialog: FC<Props> = ({ open, onKeepEditing, onDiscard, discardLabel }) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onKeepEditing} fullWidth maxWidth='xs'>
      <DialogTitle>{t('unsavedChanges.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t('unsavedChanges.text')}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onKeepEditing}>{t('unsavedChanges.keepEditing')}</Button>
        <Button color='error' variant='contained' onClick={onDiscard}>
          {discardLabel ?? t('unsavedChanges.discard')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UnsavedChangesDialog;
