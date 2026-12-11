import type { FC, ReactNode } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
} from '@mui/material';
import { useTranslation } from 'react-i18next';

type DialogProps = {
  open: boolean;
  /** Escape or a click outside the dialog. */
  onClose: () => void;
  children: ReactNode;
};

/**
 * The dialog that asks before something that can't be undone, around a `Confirmation` (or a
 * form). A confirmation that runs a mutation is mounted only while the dialog is open, keyed by
 * what it confirms, so the mutation's state (an error) starts afresh each time:
 *
 *   <ConfirmDialog open={memo !== null} onClose={onClose}>
 *     {memo && <DeleteMemoConfirm key={memo.uuid} memo={memo} ... />}
 *   </ConfirmDialog>
 */
const ConfirmDialog: FC<DialogProps> = ({ open, onClose, children }) => (
  <Dialog open={open} onClose={onClose} fullWidth maxWidth='xs'>
    {children}
  </Dialog>
);

type ConfirmationProps = {
  title: string;
  text: string;
  /** The red button's label, saying what it does. */
  confirmLabel: string;
  onConfirm: () => void;
  /** The other button's label; Cancel by default. */
  cancelLabel?: string;
  onCancel: () => void;
  /** While the confirmed action runs. */
  loading?: boolean;
  /** Why the action failed, shown above the text. */
  error?: string;
};

/** What a ConfirmDialog says, and its two buttons. */
export const Confirmation: FC<ConfirmationProps> = ({
  title,
  text,
  confirmLabel,
  onConfirm,
  cancelLabel,
  onCancel,
  loading,
  error,
}) => {
  const { t } = useTranslation();
  return (
    <>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {error && <Alert severity='error'>{error}</Alert>}
          <DialogContentText>{text}</DialogContentText>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{cancelLabel ?? t('common.cancel')}</Button>
        <Button color='error' variant='contained' loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </>
  );
};

export default ConfirmDialog;
