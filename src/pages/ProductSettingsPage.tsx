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
import { useAuth } from '../auth/useAuth';
import ConfirmDialog, { Confirmation } from '../components/ConfirmDialog';
import RetryButton from '../components/RetryButton';
import ProductDialog from '../components/catalog/ProductDialog';
import { errorMessage } from '../api/errors';
import {
  PRODUCTS_LIMIT,
  useCategoriesQuery,
  useDeleteProduct,
  useProductsQuery,
} from '../hooks/useCatalog';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { USER_SEARCH_DEBOUNCE_MS } from '../hooks/useUserSearch';
import { canManageCatalog } from '../utils/permissions';
import type { Product } from '../api/types';

/**
 * The Settings page's Products tab: the SYSTEM products everyone can pick for a shopping list,
 * with the category each goes in by default, and a search. Everyone sees them; global MODs and
 * ADMINs add, change and delete them.
 */
const ProductSettingsPage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  // Only decides what the page offers: the API checks the role again.
  const canManage = canManageCatalog(user?.role);
  const [search, setSearch] = useState('');
  // The API takes at most 64 characters, as in the user search.
  const searched = useDebouncedValue(search.trim().slice(0, 64), USER_SEARCH_DEBOUNCE_MS);
  const { data, isPending, isError, error, refetch, isRefetching } = useProductsQuery(
    searched,
    'system',
  );
  const categories = useCategoriesQuery();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const categoryName = (uuid: string | null) =>
    categories.data?.find((category) => category.uuid === uuid)?.name ?? t('catalog.noCategory');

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
        {searched ? t('productSettings.noMatches') : t('productSettings.empty')}
      </Typography>
    );
  } else {
    list = (
      <>
        <List aria-label={t('settings.tabs.products')} dense>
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
                secondary={categoryName(product.categoryUuid)}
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
        {t('productSettings.intro')}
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

      <ProductDialog editing={editing} source='SYSTEM' onClose={() => setEditing(null)} />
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

export default ProductSettingsPage;
