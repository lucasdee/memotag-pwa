import { useState, type FC, type FormEvent } from 'react';
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import ConfirmDialog from '../ConfirmDialog';
import { errorMessage, fieldErrors } from '../../api/errors';
import { useUpdateItem } from '../../hooks/useShoppingLists';
import { priceInput } from '../../utils/format';
import {
  hasErrors,
  parsePrice,
  validateItem,
  type FieldErrors,
  type ItemValues,
} from '../../utils/validation';
import type { ShoppingCategory, ShoppingListItem } from '../../api/types';

type Props = {
  listUuid: string;
  /** The item to edit; the dialog is open while this is set. */
  item: ShoppingListItem | null;
  currency: string;
  categories: ShoppingCategory[];
  onClose: () => void;
};

/** Changes an item's name, quantity, price, note and category. */
const ItemDialog: FC<Props> = ({ item, onClose, ...rest }) => (
  <ConfirmDialog open={item !== null} onClose={onClose}>
    {item && <ItemForm key={item.uuid} item={item} onDone={onClose} {...rest} />}
  </ConfirmDialog>
);

const ItemForm: FC<
  Omit<Props, 'item' | 'onClose'> & { item: ShoppingListItem; onDone: () => void }
> = ({ listUuid, item, currency, categories, onDone }) => {
  const { t } = useTranslation();
  const update = useUpdateItem(listUuid);
  const [values, setValues] = useState<ItemValues>({
    name: item.name,
    quantity: item.quantity ?? '',
    description: item.description ?? '',
    price: item.priceMinor === null ? '' : priceInput(item.priceMinor, currency),
  });
  // '' for no category: a select's value can't be null.
  const [categoryUuid, setCategoryUuid] = useState(item.categoryUuid ?? '');
  const [errors, setErrors] = useState<FieldErrors<keyof ItemValues>>({});
  const [formError, setFormError] = useState<string>();

  const field = (key: keyof ItemValues) => ({
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [key]: event.target.value });
      setErrors({ ...errors, [key]: undefined });
    },
    error: errors[key] !== undefined,
    helperText: errors[key],
  });

  const save = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    const invalid = validateItem(values, currency);
    if (hasErrors(invalid)) {
      setErrors(invalid);
      return;
    }
    update.mutate(
      {
        item,
        changes: {
          name: values.name,
          // Empty removes them.
          quantity: values.quantity.trim() || null,
          description: values.description.trim() || null,
          priceMinor: parsePrice(values.price, currency) ?? null,
          categoryUuid: categoryUuid || null,
        },
      },
      {
        onSuccess: onDone,
        onError: (error) => {
          const forFields = fieldErrors(error);
          if (hasErrors(forFields)) setErrors(forFields);
          else setFormError(errorMessage(error));
        },
      },
    );
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogTitle>{t('items.editTitle', { name: item.name })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formError && <Alert severity='error'>{formError}</Alert>}
          <TextField label={t('catalog.name')} autoFocus {...field('name')} />
          <TextField
            label={t('items.quantity')}
            {...field('quantity')}
            helperText={errors.quantity ?? t('items.quantityHelp')}
          />
          <TextField
            label={t('items.price')}
            {...field('price')}
            slotProps={{
              htmlInput: { inputMode: 'decimal' },
              input: { endAdornment: <InputAdornment position='end'>{currency}</InputAdornment> },
            }}
          />
          <TextField label={t('items.note')} multiline {...field('description')} />
          <TextField
            select
            label={t('catalog.category')}
            // A category deleted meanwhile isn't among the options.
            value={categories.some(({ uuid }) => uuid === categoryUuid) ? categoryUuid : ''}
            onChange={(event) => setCategoryUuid(event.target.value)}
          >
            <MenuItem value=''>{t('catalog.noCategory')}</MenuItem>
            {categories.map(({ uuid, name }) => (
              <MenuItem key={uuid} value={uuid}>
                {name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onDone}>{t('common.cancel')}</Button>
        <Button type='submit' variant='contained' loading={update.isPending}>
          {t('catalog.save')}
        </Button>
      </DialogActions>
    </form>
  );
};

export default ItemDialog;
