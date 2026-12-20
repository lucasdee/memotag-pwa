import { useRef, useState, type FC } from 'react';
import { Autocomplete, Box, Chip, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useTranslation } from 'react-i18next';
import CategoryLabel from '../catalog/CategoryLabel';
import VariantChooser from './VariantChooser';
import { errorMessage, fieldErrors } from '../../api/errors';
import { useCreateProduct, useFindProducts, useProductsQuery } from '../../hooks/useCatalog';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useAddItem } from '../../hooks/useShoppingLists';
import { USER_SEARCH_DEBOUNCE_MS } from '../../hooks/useUserSearch';
import { foldText } from '../../utils/format';
import { validateCatalogName } from '../../utils/validation';
import type {
  Product,
  ShoppingCategory,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
} from '../../api/types';

/** How many products the picker suggests; typing more finds the others. */
const SUGGESTIONS = 10;

/** A product to add, or the name typed: on its own (`free`), or saved to My products first. */
type Option = Product | { kind: 'free' | 'save'; name: string };

type Props = {
  listUuid: string;
  /** The list's items, to mark the products already on it. */
  items: ShoppingListItem[];
  categories: ShoppingCategory[];
};

/**
 * The field that adds items to a list: typing suggests the products whose name contains it
 * (everyone's and the user's own, with their category, marked when already on the list), and
 * offers to add the name typed as it is, or to save it to My products and add it. A product added
 * brings its name, category and unit along, and stays linked to the product; one with variants
 * first asks which (`VariantChooser`). Enter adds what was typed.
 */
const ItemPicker: FC<Props> = ({ listUuid, items, categories }) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const name = text.trim();
  // The API takes at most 64 characters, a name's length.
  const searched = useDebouncedValue(name.slice(0, 64), USER_SEARCH_DEBOUNCE_MS);
  const products = useProductsQuery(searched, 'all', searched !== '');
  const findProducts = useFindProducts();
  const add = useAddItem();
  const createProduct = useCreateProduct();
  const [finding, setFinding] = useState(false);
  // The product with variants picked, while the user chooses one.
  const [choosing, setChoosing] = useState<Product | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const sameName = (a: string, b: string) => foldText(a) === foldText(b);
  const isOf = (product: Product) => (item: ShoppingListItem) =>
    item.productUuid === product.uuid || sameName(item.name, product.name);
  const onList = (product: Product) => items.some(isOf(product));
  const variantOnList = (product: Product) => (variant: string) =>
    items.some((item) => isOf(product)(item) && sameName(item.variant ?? '', variant));
  const categoryLabel = (uuid: string | null) => {
    const category = categories.find((other) => other.uuid === uuid);
    return category && <CategoryLabel name={category.name} icon={category.icon} />;
  };
  const found = name ? (products.data ?? []).slice(0, SUGGESTIONS) : [];
  const exact = found.find((product) => sameName(product.name, name));
  const options: Option[] = [
    ...found,
    ...(name && !exact
      ? [
          { kind: 'free' as const, name },
          { kind: 'save' as const, name },
        ]
      : []),
  ];

  const failed = (failure: unknown) => setError(fieldErrors(failure).name ?? errorMessage(failure));

  const addItem = (item: ShoppingListItemCreateRequest) =>
    add.mutate(
      { listUuid, item },
      {
        onSuccess: () => {
          setText('');
          setError(undefined);
          setChoosing(null);
          // Back from the variants, ready for the next item.
          input.current?.focus();
        },
        onError: failed,
      },
    );

  const addProduct = (product: Product, variant?: string) =>
    addItem({
      name: product.name,
      categoryUuid: product.categoryUuid ?? undefined,
      unit: product.unit,
      productUuid: product.uuid,
      variant,
    });

  /** Adds a product, or asks which of its variants first. */
  const choose = (product: Product) =>
    product.variants.length > 0 ? setChoosing(product) : addProduct(product);

  const pick = async (option: Option | string | null) => {
    // One at a time; the field stays enabled, so it keeps the focus for the next item.
    if (option === null || finding || add.isPending || createProduct.isPending) return;
    if (typeof option !== 'string' && 'uuid' in option) {
      choose(option);
      return;
    }
    const typed = typeof option === 'string' ? option.trim() : option.name;
    const invalid = validateCatalogName(typed);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (typeof option !== 'string') {
      if (option.kind === 'free') addItem({ name: typed });
      else {
        createProduct.mutate(
          { name: typed, source: 'CUSTOM' },
          { onSuccess: (product) => addProduct(product), onError: failed },
        );
      }
      return;
    }
    // Enter adds the product of that name, if there is one. It is looked up rather than taken from
    // the suggestions, which only follow once typing pauses: a name typed and entered at once
    // would be added without its product and category.
    setFinding(true);
    try {
      const product = (await findProducts(typed.slice(0, 64), 'all')).find((other) =>
        sameName(other.name, typed),
      );
      if (product) choose(product);
      else addItem({ name: typed });
    } catch (failure) {
      failed(failure);
    } finally {
      setFinding(false);
    }
  };

  return (
    <Stack spacing={1}>
      <Autocomplete<Option, false, false, true>
        freeSolo
        options={options}
        // The API found them already.
        filterOptions={(all) => all}
        inputValue={text}
        // A pick resets the field to the option's label; it is cleared once the item is added.
        onInputChange={(_event, value, reason) => {
          if (reason !== 'reset') {
            setText(value);
            setError(undefined);
            setChoosing(null);
          }
        }}
        value={null}
        onChange={(_event, option) => void pick(option)}
        getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
        getOptionKey={(option) =>
          typeof option === 'string' ? option : 'uuid' in option ? option.uuid : option.kind
        }
        renderOption={({ key, ...props }, option) => (
          <Box component='li' key={key} {...props}>
            {'uuid' in option ? (
              <Stack direction='row' sx={{ alignItems: 'center', gap: 1, width: '100%' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ wordBreak: 'break-word' }}>{option.name}</Typography>
                  {option.categoryUuid && (
                    <Typography variant='body2' color='text.secondary'>
                      {categoryLabel(option.categoryUuid)}
                    </Typography>
                  )}
                </Box>
                {option.source === 'CUSTOM' && (
                  <Chip label={t('items.mine')} size='small' variant='outlined' />
                )}
                {onList(option) && <Chip label={t('items.onList')} size='small' color='primary' />}
              </Stack>
            ) : (
              <Stack direction='row' sx={{ alignItems: 'center', gap: 1 }}>
                <AddIcon fontSize='small' />
                {t(option.kind === 'free' ? 'items.addFree' : 'items.addAndSave', {
                  name: option.name,
                })}
              </Stack>
            )}
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={input}
            label={t('items.add')}
            error={error !== undefined}
            helperText={error ?? t('items.addHelp')}
          />
        )}
      />
      {choosing && (
        <VariantChooser
          key={choosing.uuid}
          product={choosing}
          onList={variantOnList(choosing)}
          onChoose={(variant) => {
            if (!add.isPending) addProduct(choosing, variant);
          }}
          onCancel={() => {
            setChoosing(null);
            input.current?.focus();
          }}
        />
      )}
    </Stack>
  );
};

export default ItemPicker;
