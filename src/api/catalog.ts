import { authFetch } from './session';
import type {
  Product,
  ProductCreateRequest,
  ProductSearchQuery,
  ProductUpdateRequest,
  ShoppingCategory,
  ShoppingCategoryRequest,
  ShoppingCategoryUpdateRequest,
} from './types';

/** Every shopping category, in the order MODs gave them. */
export const listCategories = (signal?: AbortSignal) =>
  authFetch<ShoppingCategory[]>('/shopping-categories', { signal });

/** Adds a category after the others (global MODs and ADMINs only). */
export const createCategory = (body: ShoppingCategoryRequest) =>
  authFetch<ShoppingCategory>('/shopping-categories', { method: 'POST', body });

/** Changes a category's name or icon; fields left out stay as they are. */
export const updateCategory = (uuid: string, body: ShoppingCategoryUpdateRequest) =>
  authFetch<ShoppingCategory>(`/shopping-categories/${uuid}`, { method: 'PATCH', body });

/** Deletes a category; its products stay, without one. */
export const deleteCategory = (uuid: string) =>
  authFetch<void>(`/shopping-categories/${uuid}`, { method: 'DELETE' });

/**
 * Puts the categories in this order and returns them in it. `uuids` must name every category
 * once: if one was added or deleted meanwhile, the API answers 409 and changes nothing.
 */
export const reorderCategories = (uuids: string[]) =>
  authFetch<ShoppingCategory[]>('/shopping-categories/order', { method: 'PUT', body: { uuids } });

/** Products by name: the SYSTEM ones and the user's own, or only one of them. */
export const searchProducts = (query: ProductSearchQuery = {}, signal?: AbortSignal) =>
  authFetch<Product[]>('/products', { query, signal });

/** Adds a product: SYSTEM (global MODs and ADMINs only) or the user's own (CUSTOM). */
export const createProduct = (body: ProductCreateRequest) =>
  authFetch<Product>('/products', { method: 'POST', body });

export const updateProduct = (uuid: string, body: ProductUpdateRequest) =>
  authFetch<Product>(`/products/${uuid}`, { method: 'PATCH', body });

export const deleteProduct = (uuid: string) =>
  authFetch<void>(`/products/${uuid}`, { method: 'DELETE' });
