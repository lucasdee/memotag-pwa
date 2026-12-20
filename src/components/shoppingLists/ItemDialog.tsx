import { useState, type FC, type FormEvent } from 'react';
import {
  Alert,
  Autocomplete,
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
import UnitSelect from './UnitSelect';
import CategoryLabel from '../catalog/CategoryLabel';
import { errorMessage, fieldErrors } from '../../api/errors';
import { useProductsQuery } from '../../hooks/useCatalog';
import { useUpdateItem } from '../../hooks/useShoppingLists';
import { formatPrice, priceInput, quantityInput } from '../../utils/format';
import { itemLabel, itemTotalMinor, unitSymbol } from '../../utils/items';
import {
  hasErrors,
  parsePrice,
  parseQuantity,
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

/**
 * Changes an item's name, variant (suggesting its product's), quantity and unit, unit price, note
 * and category, showing its cost.
 */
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
    quantity: quantityInput(item.quantity),
    description: item.description ?? '',
    variant: item.variant ?? '',
    unitPrice: item.unitPriceMinor === null ? '' : priceInput(item.unitPriceMinor, currency),
  });
  const [unit, setUnit] = useState(item.unit);
  // '' for no category: a select's value can't be null.
  const [categoryUuid, setCategoryUuid] = useState(item.categoryUuid ?? '');
  const [errors, setErrors] = useState<FieldErrors<keyof ItemValues>>({});
  const [formError, setFormError] = useState<string>();
  // shortcut: the API looks products up by name, not uuid, so the product is found among those
  // whose name contains the item's; one renamed since, or past the first 41, suggests nothing.
  const products = useProductsQuery(item.name.slice(0, 64), 'all', item.productUuid !== null);
  const suggestions = products.data?.find(({ uuid }) => uuid === item.productUuid)?.variants ?? [];

  const field = (key: keyof ItemValues) => ({
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [key]: event.target.value });
      setErrors({ ...errors, [key]: undefined });
    },
    error: errors[key] !== undefined,
    helperText: errors[key],
  });

  const variantField = field('variant');

  // An empty quantity is one; one that isn't a number yet (null) shows no total.
  const typedQuantity = parseQuantity(values.quantity);
  const quantity = typedQuantity === undefined ? 1 : typedQuantity;
  const unitPriceMinor = parsePrice(values.unitPrice, currency);
  const cost =
    quantity !== null && typeof unitPriceMinor === 'number'
      ? itemTotalMinor({ quantity, unitPriceMinor })
      : null;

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
          quantity: quantity ?? 1,
          unit,
          // Empty removes them.
          description: values.description.trim() || null,
          variant: values.variant.trim() || null,
          unitPriceMinor: unitPriceMinor ?? null,
          categoryUuid: categoryUuid || null,
        },
      },
      {
        onSuccess: onDone,
        onError: (error) => {
          // The API names the price by its minor unit; the form, by what is typed.
          const { unitPriceMinor: unitPrice, ...forFields } = fieldErrors(error);
          if (unitPrice) forFields.unitPrice = unitPrice;
          if (hasErrors(forFields)) setErrors(forFields);
          else setFormError(errorMessage(error));
        },
      },
    );
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogTitle>{t('items.editTitle', { name: itemLabel(item) })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formError && <Alert severity='error'>{formError}</Alert>}
          <TextField label={t('catalog.name')} autoFocus {...field('name')} />
          <Autocomplete
            freeSolo
            // The product's variants show on entering the field, as it has no button to list them.
            openOnFocus
            options={suggestions}
            // Both hold the text, so that typing and picking a suggestion each change it.
            value={values.variant}
            inputValue={values.variant}
            onChange={(_event, value) => variantField.onChange({ target: { value: value ?? '' } })}
            onInputChange={(_event, value) => variantField.onChange({ target: { value } })}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('items.variant')}
                error={variantField.error}
                helperText={variantField.helperText}
              />
            )}
          />
          <Stack direction='row' spacing={2}>
            <TextField
              label={t('items.quantity')}
              {...field('quantity')}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              sx={{ flex: 1 }}
            />
            <UnitSelect
              label={t('items.unit')}
              value={unit}
              onChange={setUnit}
              count={quantity ?? 1}
              sx={{ minWidth: 100 }}
            />
          </Stack>
          <TextField
            label={t('items.unitPrice')}
            {...field('unitPrice')}
            helperText={
              errors.unitPrice ??
              (cost === null ? undefined : t('items.total', { total: formatPrice(cost, currency) }))
            }
            slotProps={{
              htmlInput: { inputMode: 'decimal' },
              input: {
                endAdornment: (
                  <InputAdornment position='end'>{`${currency}/${unitSymbol(unit)}`}</InputAdornment>
                ),
              },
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
            {categories.map(({ uuid, name, icon }) => (
              <MenuItem key={uuid} value={uuid}>
                <CategoryLabel name={name} icon={icon} />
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
