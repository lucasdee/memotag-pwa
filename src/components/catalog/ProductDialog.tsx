import { useState, type FC, type FormEvent } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import CategoryLabel from './CategoryLabel';
import ConfirmDialog from '../ConfirmDialog';
import UnitSelect from '../shoppingLists/UnitSelect';
import { errorMessage, fieldErrors, hasStatus, isApiError } from '../../api/errors';
import { useCategoriesQuery, useCreateProduct, useUpdateProduct } from '../../hooks/useCatalog';
import { normalizeVariants, validateCatalogName, validateVariants } from '../../utils/validation';
import type { Product } from '../../api/types';

type Props = {
  /** Open while set: `new` to add a product, or the product to edit. */
  editing: Product | 'new' | null;
  /** Which catalog a new product goes in. */
  source: Product['source'];
  onClose: () => void;
};

/** Adds a product, or changes one's name, default category, default unit and variants. */
const ProductDialog: FC<Props> = ({ editing, source, onClose }) => (
  <ConfirmDialog open={editing !== null} onClose={onClose}>
    {editing && (
      <ProductForm
        key={editing === 'new' ? 'new' : editing.uuid}
        product={editing === 'new' ? undefined : editing}
        source={source}
        onDone={onClose}
      />
    )}
  </ConfirmDialog>
);

const ProductForm: FC<{ product?: Product; source: Product['source']; onDone: () => void }> = ({
  product,
  source,
  onDone,
}) => {
  const { t } = useTranslation();
  const categories = useCategoriesQuery();
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const [name, setName] = useState(product?.name ?? '');
  // '' for no category: a select's value can't be null.
  const [categoryUuid, setCategoryUuid] = useState(product?.categoryUuid ?? '');
  const [unit, setUnit] = useState(product?.unit ?? 'PIECE');
  const [variants, setVariants] = useState(product?.variants ?? []);
  const [variantsError, setVariantsError] = useState<string>();
  // '' for none: a select's value can't be null.
  const [defaultVariant, setDefaultVariant] = useState(product?.defaultVariant ?? '');
  const [nameError, setNameError] = useState<string>();
  const [formError, setFormError] = useState<string>();

  const failed = (error: unknown) => {
    // A name taken is the name's problem; anything else, such as a category deleted meanwhile,
    // the form's.
    const forName = fieldErrors(error).name ?? (hasStatus(error, 409) ? errorMessage(error) : '');
    if (forName) setNameError(forName);
    else setFormError(errorMessage(error));
    // The picked category was deleted meanwhile: reload them, so the picker stops offering it.
    if (isApiError(error) && error.code === 'CATEGORY_NOT_FOUND') void categories.refetch();
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    const invalid = validateCatalogName(name);
    if (invalid) {
      setNameError(invalid);
      return;
    }
    const options = { onSuccess: onDone, onError: failed };
    if (product) {
      update.mutate(
        {
          uuid: product.uuid,
          changes: {
            name,
            categoryUuid: categoryUuid || null,
            unit,
            variants,
            defaultVariant: defaultVariant || null,
          },
        },
        options,
      );
    } else {
      create.mutate(
        {
          name,
          categoryUuid: categoryUuid || undefined,
          unit,
          variants,
          defaultVariant: defaultVariant || undefined,
          source,
        },
        options,
      );
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogTitle>
        {product
          ? t('productSettings.editTitle', { name: product.name })
          : t('productSettings.addTitle')}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formError && <Alert severity='error'>{formError}</Alert>}
          <TextField
            label={t('catalog.name')}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(undefined);
            }}
            error={nameError !== undefined}
            helperText={nameError}
            autoFocus
          />
          <TextField
            select
            label={t('catalog.category')}
            // Until the categories load, MUI would warn of a value none of the options has.
            value={categories.data?.some(({ uuid }) => uuid === categoryUuid) ? categoryUuid : ''}
            onChange={(event) => setCategoryUuid(event.target.value)}
            helperText={t('productSettings.categoryHelp')}
          >
            <MenuItem value=''>{t('catalog.noCategory')}</MenuItem>
            {(categories.data ?? []).map(({ uuid, name: category, icon }) => (
              <MenuItem key={uuid} value={uuid}>
                <CategoryLabel name={category} icon={icon} />
              </MenuItem>
            ))}
          </TextField>
          <UnitSelect label={t('catalog.defaultUnit')} value={unit} onChange={setUnit} />
          <Autocomplete
            multiple
            freeSolo
            // What is typed becomes a chip on leaving the field too, so it isn't lost.
            autoSelect
            options={[]}
            value={variants}
            onChange={(_event, typed) => {
              const next = normalizeVariants(typed);
              const invalid = validateVariants(next);
              setVariantsError(invalid);
              if (invalid) return;
              setVariants(next);
              // Removing the default's chip removes the default, for good: typing it again doesn't.
              if (!next.includes(defaultVariant)) setDefaultVariant('');
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('catalog.variants')}
                error={variantsError !== undefined}
                helperText={variantsError ?? t('catalog.variantsHelp')}
              />
            )}
          />
          <TextField
            select
            label={t('catalog.defaultVariant')}
            value={defaultVariant}
            onChange={(event) => setDefaultVariant(event.target.value)}
            disabled={variants.length === 0}
            helperText={t('catalog.defaultVariantHelp')}
          >
            <MenuItem value=''>{t('catalog.noDefaultVariant')}</MenuItem>
            {variants.map((variant) => (
              <MenuItem key={variant} value={variant}>
                {variant}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onDone}>{t('common.cancel')}</Button>
        <Button type='submit' variant='contained' loading={create.isPending || update.isPending}>
          {t('catalog.save')}
        </Button>
      </DialogActions>
    </form>
  );
};

export default ProductDialog;
