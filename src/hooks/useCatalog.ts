import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  listCategories,
  reorderCategories,
  searchProducts,
  updateCategory,
  updateProduct,
} from '../api/catalog';
import type {
  ProductSearchQuery,
  ProductUpdateRequest,
  ShoppingCategory,
  ShoppingCategoryUpdateRequest,
} from '../api/types';

const categoriesKey = ['shoppingCategories'] as const;
const productsKey = ['products'] as const;

/** How many products a list shows at most; a search finds the others. */
export const PRODUCTS_LIMIT = 40;

/** Every shopping category, in their order. */
export const useCategoriesQuery = () =>
  useQuery({ queryKey: categoriesKey, queryFn: ({ signal }) => listCategories(signal) });

const useRefetchCategories = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: categoriesKey });
};

export const useCreateCategory = () => {
  const refetch = useRefetchCategories();
  return useMutation({ mutationFn: createCategory, onSuccess: refetch });
};

export const useUpdateCategory = () => {
  const refetch = useRefetchCategories();
  return useMutation({
    mutationFn: ({ uuid, changes }: { uuid: string; changes: ShoppingCategoryUpdateRequest }) =>
      updateCategory(uuid, changes),
    onSuccess: refetch,
  });
};

/** Deletes a category; its products, now without one, are refetched too. */
export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: categoriesKey }),
        queryClient.invalidateQueries({ queryKey: productsKey }),
      ]),
  });
};

/**
 * Saves a new order of the categories, given as the categories in it. The order shows at
 * once, so a dragged category doesn't jump back while it is saved. If saving fails, the old
 * order comes back and the categories are refetched: after a 409, someone added or deleted
 * one meanwhile.
 */
export const useReorderCategories = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ordered: ShoppingCategory[]) => reorderCategories(ordered.map(({ uuid }) => uuid)),
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: categoriesKey });
      const previous = queryClient.getQueryData<ShoppingCategory[]>(categoriesKey);
      queryClient.setQueryData(categoriesKey, ordered);
      return { previous };
    },
    onError: (_error, _ordered, context) => {
      queryClient.setQueryData(categoriesKey, context?.previous);
      void queryClient.invalidateQueries({ queryKey: categoriesKey });
    },
    onSuccess: (categories) => queryClient.setQueryData(categoriesKey, categories),
  });
};

/**
 * Products by name from `source`, those whose name contains `search` if it isn't empty. Holds
 * one more than `PRODUCTS_LIMIT` when there are more to find.
 */
const productsQuery = (search: string, source: ProductSearchQuery['source']) => ({
  queryKey: [...productsKey, source, search],
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    searchProducts({ search: search || undefined, source, limit: PRODUCTS_LIMIT + 1 }, signal),
});

/**
 * The products of `productsQuery`. The previous list stays while a search loads. Nothing is
 * loaded while it isn't `enabled`.
 */
export const useProductsQuery = (
  search: string,
  source: ProductSearchQuery['source'],
  enabled = true,
) => useQuery({ ...productsQuery(search, source), placeholderData: keepPreviousData, enabled });

/**
 * Finds the products of `productsQuery` now, for an action that can't wait for a search typed in
 * to catch up; from the cache when that search has already loaded them.
 */
export const useFindProducts = () => {
  const queryClient = useQueryClient();
  return (search: string, source: ProductSearchQuery['source']) =>
    queryClient.fetchQuery(productsQuery(search, source));
};

const useRefetchProducts = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: productsKey });
};

export const useCreateProduct = () => {
  const refetch = useRefetchProducts();
  return useMutation({ mutationFn: createProduct, onSuccess: refetch });
};

export const useUpdateProduct = () => {
  const refetch = useRefetchProducts();
  return useMutation({
    mutationFn: ({ uuid, changes }: { uuid: string; changes: ProductUpdateRequest }) =>
      updateProduct(uuid, changes),
    onSuccess: refetch,
  });
};

export const useDeleteProduct = () => {
  const refetch = useRefetchProducts();
  return useMutation({ mutationFn: deleteProduct, onSuccess: refetch });
};
