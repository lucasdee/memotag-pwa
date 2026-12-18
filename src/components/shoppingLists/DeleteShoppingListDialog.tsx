import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmDialog, { Confirmation } from '../ConfirmDialog';
import { useDeleteShoppingList } from '../../hooks/useShoppingLists';
import { errorMessage } from '../../api/errors';
import type { ShoppingList } from '../../api/types';

type Props = {
  /** The list to delete; the dialog is open while this is set. */
  list: ShoppingList | null;
  onClose: () => void;
  onDeleted: (list: ShoppingList) => void;
};

/** Asks before deleting a shopping list. Only offered to its author and ADMINs. */
const DeleteShoppingListDialog: FC<Props> = ({ list, onClose, onDeleted }) => (
  <ConfirmDialog open={list !== null} onClose={onClose}>
    {list && <DeleteConfirm key={list.uuid} list={list} onClose={onClose} onDeleted={onDeleted} />}
  </ConfirmDialog>
);

const DeleteConfirm: FC<Props & { list: ShoppingList }> = ({ list, onClose, onDeleted }) => {
  const remove = useDeleteShoppingList();
  const { t } = useTranslation();

  return (
    <Confirmation
      title={t('deleteShoppingList.title', { title: list.title })}
      text={t('deleteShoppingList.text')}
      error={remove.isError ? errorMessage(remove.error) : undefined}
      confirmLabel={t('common.delete')}
      loading={remove.isPending}
      onConfirm={() => remove.mutate(list.uuid, { onSuccess: () => onDeleted(list) })}
      onCancel={onClose}
    />
  );
};

export default DeleteShoppingListDialog;
