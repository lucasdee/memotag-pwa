import { useState, type FC } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/useAuth';
import ConfirmDialog, { Confirmation } from '../ConfirmDialog';
import RetryButton from '../RetryButton';
import CategoryLabel from './CategoryLabel';
import ProductDialog from './ProductDialog';
import { errorMessage } from '../../api/errors';
import {
  PRODUCTS_LIMIT,
  useCategoriesQuery,
  useDeleteProduct,
  useProductsQuery,
} from '../../hooks/useCatalog';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { USER_SEARCH_DEBOUNCE_MS } from '../../hooks/useUserSearch';
import { unitSymbol } from '../../utils/items';
import { canManageCatalog } from '../../utils/permissions';
import type { Product } from '../../api/types';

// Texts that differ between the catalogs, one flat map each, which i18next-cli can follow.
const INTRO = { SYSTEM: 'productSettings.intro', CUSTOM: 'myProducts.intro' } as const;
const EMPTY = { SYSTEM: 'productSettings.empty', CUSTOM: 'myProducts.empty' } as const;
const LIST_LABEL = { SYSTEM: 'settings.tabs.products', CUSTOM: 'myProducts.title' } as const;

const QUERY_SOURCE = { SYSTEM: 'system', CUSTOM: 'mine' } as const;

/**
 * Products of one catalog, with the category each goes in by default, and a search: the SYSTEM
 * ones everyone can pick for a shopping list (the Settings page's Products tab), which everyone
 * sees and global MODs and ADMINs add, change and delete; or the user's own (My products), which
 * only they see and change.
 */
const ProductCatalog: FC<{ source: Product['source'] }> = ({ source }) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  // Only decides what the page offers: the API checks the role again.
  const canManage = source === 'CUSTOM' || canManageCatalog(user?.role);
  const [search, setSearch] = useState('');
  // The API takes at most 64 characters, as in the user search.
  const searched = useDebouncedValue(search.trim().slice(0, 64), USER_SEARCH_DEBOUNCE_MS);
  const { data, isPending, isError, error, refetch, isRefetching } = useProductsQuery(
    searched,
    QUERY_SOURCE[source],
  );
  const categories = useCategoriesQuery();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  /** A product's category, with its icon, and its unit unless pieces. */
  const details = ({ categoryUuid, unit }: Product) => {
    const category = categories.data?.find(({ uuid }) => uuid === categoryUuid);
    return (
      <>
        <CategoryLabel
          name={category?.name ?? t('catalog.noCategory')}
          icon={category?.icon ?? null}
        />
        {/* Pieces are what an item is unless told otherwise. */}
        {unit !== 'PIECE' && ` · ${unitSymbol(unit)}`}
      </>
    );
  };

  let list;
  if (isPending) {
    list = (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress aria-label={t('productSettings.loading')} />
      </Box>
    );
  } else if (isError) {
    list = (
      <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
        {t('productSettings.loadFailed', { error: errorMessage(error) })}
      </Alert>
    );
  } else if (data.length === 0) {
    list = (
      <Typography color='text.secondary'>
        {searched ? t('productSettings.noMatches') : t(EMPTY[source])}
      </Typography>
    );
  } else {
    list = (
      <>
        <List aria-label={t(LIST_LABEL[source])} dense>
          {data.slice(0, PRODUCTS_LIMIT).map((product) => (
            <ListItem
              key={product.uuid}
              disableGutters
              secondaryAction={
                canManage && (
                  <>
                    <IconButton
                      size='small'
                      aria-label={t('productSettings.edit', { name: product.name })}
                      onClick={() => setEditing(product)}
                    >
                      <EditIcon fontSize='small' />
                    </IconButton>
                    <IconButton
                      size='small'
                      edge='end'
                      aria-label={t('productSettings.delete', { name: product.name })}
                      onClick={() => setDeleting(product)}
                    >
                      <DeleteIcon fontSize='small' />
                    </IconButton>
                  </>
                )
              }
            >
              <ListItemText
                primary={product.name}
                secondary={details(product)}
                sx={{ wordBreak: 'break-word', pr: canManage ? 9 : 0 }}
              />
            </ListItem>
          ))}
        </List>
        {data.length > PRODUCTS_LIMIT && (
          <Typography variant='caption' color='text.secondary'>
            {t('productSettings.more', { limit: PRODUCTS_LIMIT })}
          </Typography>
        )}
      </>
    );
  }

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {t(INTRO[source])}
        {!canManage && ` ${t('catalog.modsOnly')}`}
      </Typography>
      {canManage && (
        <Button
          variant='contained'
          startIcon={<AddIcon />}
          onClick={() => setEditing('new')}
          sx={{ alignSelf: 'flex-start' }}
        >
          {t('productSettings.add')}
        </Button>
      )}
      <TextField
        type='search'
        label={t('productSettings.search')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {list}

      <ProductDialog editing={editing} source={source} onClose={() => setEditing(null)} />
      <ConfirmDialog open={deleting !== null} onClose={() => setDeleting(null)}>
        {deleting && (
          <DeleteProductConfirm
            key={deleting.uuid}
            product={deleting}
            onDone={() => setDeleting(null)}
          />
        )}
      </ConfirmDialog>
    </Stack>
  );
};

/** Asks before deleting a product, then deletes it. */
const DeleteProductConfirm: FC<{ product: Product; onDone: () => void }> = ({
  product,
  onDone,
}) => {
  const { t } = useTranslation();
  const remove = useDeleteProduct();
  return (
    <Confirmation
      title={t('productSettings.deleteTitle', { name: product.name })}
      text={t('productSettings.deleteText')}
      confirmLabel={t('common.delete')}
      onConfirm={() => remove.mutate(product.uuid, { onSuccess: onDone })}
      onCancel={onDone}
      loading={remove.isPending}
      error={remove.isError ? errorMessage(remove.error) : undefined}
    />
  );
};

export default ProductCatalog;
