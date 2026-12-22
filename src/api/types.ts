// The API's request and response types, generated from its OpenAPI spec
// (see scripts/sync-api-types.mjs). Nothing here is written by hand.
import type {
  Api,
  Memo,
  MemoOnUser,
  ShoppingList,
  ShoppingListOnUser,
  User,
} from './generated/api';

export type {
  AuthResponse,
  CategoryIcon,
  ChangePasswordRequest,
  DeleteAccountRequest,
  ErrorCode,
  ErrorResponse,
  FieldError,
  ItemUnit,
  LoginRequest,
  Memo,
  MemoAssignment,
  MemoCreateRequest,
  MemoOnUser,
  MemoOnUserCreateRequest,
  MemoPage,
  MemoUpdateRequest,
  Overview,
  Product,
  ProductCreateRequest,
  ProductUpdateRequest,
  RegisterRequest,
  ResendVerificationRequest,
  ShoppingCategory,
  ShoppingCategoryRequest,
  ShoppingCategoryUpdateRequest,
  ShoppingList,
  ShoppingListAssignment,
  ShoppingListCreateRequest,
  ShoppingListCurrencyRequest,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
  ShoppingListItemUpdateRequest,
  ShoppingListOnUser,
  ShoppingListOnUserCreateRequest,
  ShoppingListPage,
  ShoppingListSummary,
  ShoppingListTagCount,
  ShoppingListUpdateRequest,
  SystemSettings,
  SystemSettingsUpdateRequest,
  TagCount,
  User,
  UserRoleUpdateRequest,
  UserUpdateRequest,
  UserSummary,
  UserWithRole,
  VerifyEmailRequest,
} from './generated/api';

/** A user's global role, or their role on a memo. */
export type Role = User['role'];

type GeneratedApi = Api<unknown>;

/** Query parameters of `GET /users`. */
export type UserSearchQuery = NonNullable<Parameters<GeneratedApi['users']['searchUsers']>[0]>;

/** Query parameters of `GET /products`. */
export type ProductSearchQuery = NonNullable<
  Parameters<GeneratedApi['products']['searchProducts']>[0]
>;

/** Query parameters of `GET /users/roles`. */
export type UserRolesQuery = NonNullable<Parameters<GeneratedApi['users']['listUserRoles']>[0]>;

/** Query parameters of `GET /memos`. */
export type MemoListQuery = NonNullable<Parameters<GeneratedApi['memos']['listMyMemos']>[0]>;

/** An entry of `GET /memos`' `items`, which always include the memo. */
export type MemoListItem = MemoOnUser & { memo: Memo };

/** Query parameters of `GET /shopping-lists`. */
export type ShoppingListQuery = NonNullable<
  Parameters<GeneratedApi['shoppingLists']['listMyLists']>[0]
>;

/** An entry of `GET /shopping-lists`' `items`, which always include the list. */
export type ShoppingListEntry = ShoppingListOnUser & { list: ShoppingList };
