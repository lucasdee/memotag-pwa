import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from '../ConfirmDialog';
import { useDeleteMemo } from '../../hooks/useMemos';
import { errorMessage } from '../../api/errors';
import type { Memo } from '../../api/types';

type Props = {
  /** The memo to delete; the dialog is open while this is set. */
  memo: Memo | null;
  onClose: () => void;
  onDeleted: (memo: Memo) => void;
};

/** Asks before deleting a memo. Only offered to the memo's author and ADMINs. */
const DeleteMemoDialog: FC<Props> = ({ memo, onClose, onDeleted }) => (
  <ConfirmDialog open={memo !== null} onClose={onClose}>
    {memo && (
      <DeleteMemoConfirm key={memo.uuid} memo={memo} onClose={onClose} onDeleted={onDeleted} />
    )}
  </ConfirmDialog>
);

const DeleteMemoConfirm: FC<Props & { memo: Memo }> = ({ memo, onClose, onDeleted }) => {
  const deleteMemo = useDeleteMemo();
  const { t } = useTranslation();

  return (
    <Confirmation
      title={t('deleteMemo.title', { title: memo.title })}
      text={t('deleteMemo.text')}
      error={deleteMemo.isError ? errorMessage(deleteMemo.error) : undefined}
      confirmLabel={t('common.delete')}
      loading={deleteMemo.isPending}
      onConfirm={() => deleteMemo.mutate(memo.uuid, { onSuccess: () => onDeleted(memo) })}
      onCancel={onClose}
    />
  );
};

export default DeleteMemoDialog;
