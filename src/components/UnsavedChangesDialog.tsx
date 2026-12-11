import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from './ConfirmDialog';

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
    <ConfirmDialog open={open} onClose={onKeepEditing}>
      <Confirmation
        title={t('unsavedChanges.title')}
        text={t('unsavedChanges.text')}
        confirmLabel={discardLabel ?? t('unsavedChanges.discard')}
        onConfirm={onDiscard}
        cancelLabel={t('unsavedChanges.keepEditing')}
        onCancel={onKeepEditing}
      />
    </ConfirmDialog>
  );
};

export default UnsavedChangesDialog;
