// Copied from memotag-api/generated/api.ts. Do not edit;
// run `npm run types:sync` after the backend API changes.
/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

/** The languages memotag-pwa is in, and so the emails the API sends. */
export type EmailLanguage = "en" | "pl";

/** The icon a category shows: one of the drawings the PWA has. */
export type CategoryIcon =
  | "FRUIT"
  | "VEGETABLES"
  | "BREAD"
  | "DAIRY"
  | "MEAT"
  | "COLD_CUTS"
  | "FISH_SEAFOOD"
  | "FROZEN"
  | "PASTA_RICE_GRAINS"
  | "BAKING"
  | "CANNED_PRESERVES"
  | "SPICES"
  | "SAUCES_CONDIMENTS"
  | "OILS_VINEGARS"
  | "SWEETS"
  | "SALTY_SNACKS"
  | "COFFEE_TEA"
  | "DRINKS"
  | "ALCOHOL"
  | "READY_MEALS"
  | "HOUSEHOLD_CHEMICALS"
  | "COSMETICS_HYGIENE"
  | "PAPER_PRODUCTS"
  | "BABY"
  | "PETS"
  | "ELECTRONICS";

/**
 * What an item's quantity counts, and what its unit price is per: pieces, kilograms, litres,
 * packs or metres.
 */
export type ItemUnit = "PIECE" | "KG" | "L" | "PACK" | "M";

/**
 * Codes for errors that aren't thrown as an AuthError, ForbiddenError, NotFoundError,
 * ConflictError, UnprocessableError or ServiceUnavailableError: validation, database errors
 * caused by the request's data, malformed requests, rate limits and unexpected errors.
 */
export type HandlerErrorCode =
  | "VALIDATION_FAILED"
  | "VALUE_TOO_LONG"
  | "DUPLICATE_VALUE"
  | "REFERENCE_MISSING"
  | "RESOURCE_NOT_FOUND"
  | "BAD_REQUEST"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_ERROR";

/** 503 codes: a service the API depends on, such as the mail server, failed. */
export type ServiceUnavailableErrorCode = "EMAIL_SEND_FAILED";

/**
 * 422 codes: the request is valid, but a rule that needs more than the field itself refuses it.
 * They have codes of their own, unlike the field checks' VALIDATION_FAILED, so that clients can
 * word them in their own language.
 */
export type UnprocessableErrorCode =
  | "PASSWORD_TOO_COMMON"
  | "PASSWORD_BREACHED";

/** 409 codes: the request clashes with what is already there. */
export type ConflictErrorCode =
  | "USERNAME_TAKEN"
  | "MEMO_CHANGED"
  | "ALREADY_ASSIGNED"
  | "LAST_ADMIN"
  | "CATEGORY_NAME_TAKEN"
  | "PRODUCT_NAME_TAKEN"
  | "CATEGORY_ORDER_CHANGED"
  | "SHOPPING_LIST_CHANGED"
  | "SHOPPING_LIST_ALREADY_ASSIGNED"
  | "SHOPPING_LIST_FULL"
  | "SHOPPING_LIST_CURRENCY_LOCKED";

/** 404 codes: something the request names doesn't exist. */
export type NotFoundErrorCode =
  | "ROUTE_NOT_FOUND"
  | "USER_NOT_FOUND"
  | "NOT_ASSIGNED"
  | "CATEGORY_NOT_FOUND"
  | "PRODUCT_NOT_FOUND"
  | "SHOPPING_LIST_NOT_ASSIGNED"
  | "SHOPPING_LIST_ITEM_NOT_FOUND";

/** 403 codes: the caller may not do this. */
export type ForbiddenErrorCode =
  | "REGISTRATION_CLOSED"
  | "EMAIL_NOT_VERIFIED"
  | "VERIFICATION_CODE_INVALID"
  | "VERIFICATION_CODE_EXPIRED"
  | "INCORRECT_PASSWORD"
  | "SETTINGS_ADMIN_ONLY"
  | "TOKENS_ADMIN_ONLY"
  | "ROLES_ADMIN_ONLY"
  | "CATALOG_MOD_ONLY"
  | "MEMO_NO_ACCESS"
  | "MEMO_EDIT_FORBIDDEN"
  | "MEMO_DELETE_FORBIDDEN"
  | "MEMO_ASSIGN_FORBIDDEN"
  | "ROLE_NOT_ASSIGNABLE"
  | "AUTHOR_NOT_REMOVABLE"
  | "ASSIGNMENT_REMOVE_FORBIDDEN"
  | "SHOPPING_LIST_NO_ACCESS"
  | "SHOPPING_LIST_EDIT_FORBIDDEN"
  | "SHOPPING_LIST_DELETE_FORBIDDEN"
  | "SHOPPING_LIST_ASSIGN_FORBIDDEN"
  | "SHOPPING_LIST_ROLE_NOT_ASSIGNABLE"
  | "SHOPPING_LIST_AUTHOR_NOT_REMOVABLE"
  | "SHOPPING_LIST_ASSIGNMENT_REMOVE_FORBIDDEN";

/** 401 codes: the caller isn't, or is no longer, authenticated. */
export type AuthErrorCode =
  | "TOKEN_MISSING"
  | "TOKEN_INVALID"
  | "REFRESH_TOKEN_MISSING"
  | "REFRESH_TOKEN_INVALID"
  | "REFRESH_TOKEN_REUSED"
  | "REFRESH_TOKEN_EXPIRED"
  | "INVALID_CREDENTIALS";

/** What other users may see of a user: enough to pick them, nothing private. */
export interface UserSummary {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  uuid: string;
  /** @example "jdoe" */
  username: string;
  /** @example "John Doe" */
  displayName?: string | null;
}

/** A user with their global role, as admins see users to manage roles. No email address. */
export interface UserWithRole {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  uuid: string;
  /** @example "jdoe" */
  username: string;
  /** @example "John Doe" */
  displayName?: string | null;
  /** @example "MOD" */
  role: "USER" | "MOD" | "ADMIN";
}

/** Every code an error response can carry. */
export type ErrorCode =
  | AuthErrorCode
  | ForbiddenErrorCode
  | NotFoundErrorCode
  | ConflictErrorCode
  | UnprocessableErrorCode
  | ServiceUnavailableErrorCode
  | HandlerErrorCode;

/** One invalid field of a 422 response. */
export interface FieldError {
  /** @example "Please provide a title that is at least 3 characters long" */
  message: string;
  /** The value that was sent, if there was one. */
  value?: any;
}

/** Construct a type with a set of properties K of type T */
export type RecordStringFieldError = Record<string, FieldError>;

/** The body of every error response. */
export interface ErrorResponse {
  /**
   * What went wrong, as a stable name for programs to tell errors apart. Unlike `message`,
   * a code never changes its meaning.
   * @example "MEMO_NO_ACCESS"
   */
  code: ErrorCode;
  /**
   * What went wrong, as an English sentence for people.
   * @example "Memo not found or you do not have access to it"
   */
  message: string;
  /** Only with `VALIDATION_FAILED`: the invalid fields, keyed like `body.title`. */
  details?: RecordStringFieldError;
}

/** Gives a user another global role. */
export interface UserRoleUpdateRequest {
  /**
   * The user's new global role.
   * @example "MOD"
   */
  role: "USER" | "MOD" | "ADMIN";
}

export interface User {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  uuid: string;
  /** @example "admin" */
  username: string;
  /** @example "admin@example.com" */
  email: string;
  /** @example "John Doe" */
  displayName?: string | null;
  /** @example "USER" */
  role: "USER" | "MOD" | "ADMIN";
  /**
   * The ISO 4217 code of the currency your new shopping lists are in; USD for a new account.
   * @example "PLN"
   */
  currency: string;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  createdAt: string;
}

/** A memo as an overview shows it: enough to name and open it, without its content. */
export interface MemoSummary {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  uuid: string;
  /** @example "My first memo" */
  title: string;
  /**
   * When the memo was last edited; its creation time if it never was.
   * @format date-time
   * @example "2024-01-02T00:00:00.000Z"
   */
  updatedAt: string;
}

/** A shopping list as an overview shows it: its title and how far along it is. */
export interface ShoppingListSummary {
  /** @example "0b6e2f8a-5d1c-4f3e-9a7b-2c8d4e6f1a3b" */
  uuid: string;
  /** @example "Weekend shopping" */
  title: string;
  /**
   * @format double
   * @example 10
   */
  itemCount: number;
  /**
   * How many of its items are checked.
   * @format double
   * @example 3
   */
  checkedCount: number;
  /**
   * Whether every item is checked. A list without items isn't completed.
   * @example false
   */
  completed: boolean;
}

/** What a client shows first: how many memos and shopping lists you have, and the latest. */
export interface Overview {
  /**
   * How many memos are assigned to you, your own included.
   * @format double
   * @example 12
   */
  memoCount: number;
  /**
   * How many shopping lists are assigned to you, your own included.
   * @format double
   * @example 3
   */
  shoppingListCount: number;
  /** Your 5 memos edited last, by anyone, last edited first. */
  recentMemos: MemoSummary[];
  /**
   * Your 5 shopping lists changed last, by anyone, last changed first. Adding, editing or checking
   * an item counts as a change, though it leaves the list's `updatedAt`; deleting one doesn't.
   */
  recentShoppingLists: ShoppingListSummary[];
}

/** Changes to your own account. Fields left out stay as they are. */
export interface UserUpdateRequest {
  /**
   * Stored trimmed; null or only spaces removes it.
   * @maxLength 64
   * @example "John Doe"
   */
  displayName?: string | null;
  /**
   * The currency your new shopping lists are in. Lists you already have keep theirs.
   * @pattern ^[A-Z]{3}$
   * @example "EUR"
   */
  currency?: string;
}

/** Confirms deleting your own account. */
export interface DeleteAccountRequest {
  /**
   * Your current password.
   * @minLength 1
   * @maxLength 72
   * @example "secret123"
   */
  password: string;
}

export interface TagCount {
  /** @example "groceries" */
  name: string;
  /**
   * How many of the caller's memos carry the tag.
   * @format double
   * @example 3
   */
  memoCount: number;
}

export interface ShoppingListTagCount {
  /** @example "groceries" */
  name: string;
  /**
   * How many of the caller's shopping lists carry the tag.
   * @format double
   * @example 3
   */
  listCount: number;
}

/**
 * An item on a shopping list. Its name and category are its own: picked from a product, they
 * were copied, and `productUuid` links to that product while it exists. It costs its quantity
 * times its unit price, rounded half up to the minor unit.
 */
export interface ShoppingListItem {
  /** @example "7d2a1c3e-8f4b-4a6d-9e1c-2b3a4c5d6e7f" */
  uuid: string;
  /** @example "Milk" */
  name: string;
  /** @example "The organic one" */
  description: string | null;
  /**
   * The variant it was picked as, such as a size; null for none.
   * @example "60 l"
   */
  variant: string | null;
  /**
   * How many units, with at most 2 decimals; 1 unless set.
   * @format double
   * @example 2
   */
  quantity: number;
  /**
   * What an item's quantity counts, and what its unit price is per: pieces, kilograms, litres,
   * packs or metres.
   * @example "L"
   */
  unit: ItemUnit;
  /**
   * The price of one unit, in the currency's minor unit (grosze for PLN).
   * @format double
   * @example 399
   */
  unitPriceMinor: number | null;
  /** @example "7c9e6679-7425-40de-944b-e07fc1f90ae7" */
  categoryUuid: string | null;
  /**
   * The product it was picked from, while that exists; null for one typed in.
   * @example "550e8400-e29b-41d4-a716-446655440000"
   */
  productUuid: string | null;
  /**
   * Where that product is: everyone's (SYSTEM) or someone's own (CUSTOM); null without one.
   * @example "SYSTEM"
   */
  source: "SYSTEM" | "CUSTOM" | null;
  /** @example true */
  checked: boolean;
  /**
   * When it was checked; null while it isn't.
   * @format date-time
   * @example "2024-01-02T10:42:00.000Z"
   */
  checkedAt: string | null;
  /**
   * Who checked it; null while it isn't, or once their account is deleted.
   * @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e"
   */
  checkedByUuid: string | null;
  /** @example "bob" */
  checkedByUsername: string | null;
  /** @example "Bob" */
  checkedByDisplayName: string | null;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  createdAt: string;
}

/**
 * A new item. Picked from a product, the client sends its name, category and unit too, and the
 * variant chosen.
 */
export interface ShoppingListItemCreateRequest {
  /**
   * Stored trimmed.
   * @minLength 1
   * @maxLength 64
   * @example "Milk"
   */
  name: string;
  /**
   * @maxLength 256
   * @example "The organic one"
   */
  description?: string;
  /**
   * The variant picked, such as a size. Its own text, like the name: it needn't be one of the
   * product's variants.
   * @maxLength 32
   * @example "60 l"
   */
  variant?: string;
  /**
   * How many units, with at most 2 decimals. Left out, 1.
   * @format float
   * @min 0.01
   * @max 9999.99
   * @example 2
   */
  quantity?: number;
  /**
   * Left out, PIECE.
   * @example "L"
   */
  unit?: ItemUnit;
  /**
   * The price of one unit, in the currency's minor unit.
   * @format int32
   * @min 0
   * @max 999999999
   * @example 399
   */
  unitPriceMinor?: number;
  /** @example "7c9e6679-7425-40de-944b-e07fc1f90ae7" */
  categoryUuid?: string;
  /**
   * The product it was picked from: a SYSTEM one, or one of your own.
   * @example "550e8400-e29b-41d4-a716-446655440000"
   */
  productUuid?: string;
}

/** Changes to an item. Fields left out stay as they are; null removes an optional one. */
export interface ShoppingListItemUpdateRequest {
  /**
   * Stored trimmed.
   * @minLength 1
   * @maxLength 64
   * @example "Whole milk"
   */
  name?: string;
  /**
   * @maxLength 256
   * @example null
   */
  description?: string | null;
  /**
   * The variant, such as a size; null removes it.
   * @maxLength 32
   * @example "80 l"
   */
  variant?: string | null;
  /**
   * How many units, with at most 2 decimals.
   * @format float
   * @min 0.01
   * @max 9999.99
   * @example 3
   */
  quantity?: number;
  /**
   * What an item's quantity counts, and what its unit price is per: pieces, kilograms, litres,
   * packs or metres.
   * @example "L"
   */
  unit?: ItemUnit;
  /**
   * The price of one unit; null removes it.
   * @format int32
   * @min 0
   * @max 999999999
   * @example 449
   */
  unitPriceMinor?: number | null;
  /** @example "7c9e6679-7425-40de-944b-e07fc1f90ae7" */
  categoryUuid?: string | null;
}

/** Checks or unchecks an item: the state to set, so two people tapping it don't undo each other. */
export interface ShoppingListItemCheckRequest {
  /** @example true */
  checked: boolean;
}

export interface ShoppingList {
  /** @example "0b6e2f8a-5d1c-4f3e-9a7b-2c8d4e6f1a3b" */
  uuid: string;
  /** @example "Weekend shopping" */
  title: string;
  /**
   * Markdown, like a memo's content; empty when the list has none.
   * @example "For the barbecue on Saturday."
   */
  description: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  authorUuid: string;
  /** @example "alice" */
  authorUsername: string;
  /**
   * The author's display name, or null if they have not set one.
   * @example "Alice"
   */
  authorDisplayName: string | null;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  createdAt: string;
  /**
   * When the list's title, description, tags or currency were last changed; its creation time if
   * never.
   * @format date-time
   * @example "2024-01-02T00:00:00.000Z"
   */
  updatedAt: string;
  /**
   * Who last edited the list; null if no one has, or their account was deleted since.
   * @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e"
   */
  updatedByUuid: string | null;
  /**
   * The last editor's username; null like `updatedByUuid`.
   * @example "bob"
   */
  updatedByUsername: string | null;
  /**
   * The last editor's display name; null if they have not set one, or like `updatedByUuid`.
   * @example "Bob"
   */
  updatedByDisplayName: string | null;
  /**
   * Starts at 1 and goes up with every edit of the title, description or tags. Send it back as
   * `expectedVersion` when saving an edit, so the save is refused if someone else changed the
   * list meanwhile.
   * @format double
   * @example 2
   */
  version: number;
  /**
   * The list's tags, lowercased and sorted.
   * @example ["groceries","weekend"]
   */
  tags: string[];
  /**
   * How many items the list has.
   * @format double
   * @example 10
   */
  itemCount: number;
  /**
   * How many of its items are checked.
   * @format double
   * @example 3
   */
  checkedCount: number;
  /**
   * Whether every item is checked. A list without items isn't completed.
   * @example false
   */
  completed: boolean;
  /**
   * What the priced items cost together, in the currency's minor unit: each item's quantity times
   * its unit price, rounded half up per item. Null if no item has a price.
   * @format double
   * @example 3247
   */
  totalMinor: number | null;
  /**
   * The ISO 4217 code of the currency the list's prices are in: its author's default when it was
   * created. It changes only while no item has a price.
   * @example "PLN"
   */
  currency: string;
}

/** Your assignment to a shopping list, with the list where it is included. */
export interface ShoppingListOnUser {
  /** @example "0b6e2f8a-5d1c-4f3e-9a7b-2c8d4e6f1a3b" */
  listUuid: string;
  /** @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e" */
  userUuid: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  assignedByUuid: string;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  assignedAt: string;
  /**
   * Your role on the list, not your global role.
   * @example "USER"
   */
  role: "USER" | "MOD" | "ADMIN";
  list?: ShoppingList;
}

/** A page of the shopping lists assigned to you, newest first. */
export interface ShoppingListPage {
  items: ShoppingListOnUser[];
  /**
   * Pass it as `cursor` to get the next page; null on the last page. It is opaque: send it
   * back unchanged, and don't build or read it, as its format may change.
   * @example "eyJzIjoibmV3ZXN0IiwiYyI6IjIwMjQtMDEtMDFUMDA6MDA6MDAuMDAwWiIsInUiOiIwYjZlMmY4YS01ZDFjLTRmM2UtOWE3Yi0yYzhkNGU2ZjFhM2IifQ"
   */
  nextCursor: string | null;
}

/**
 * A tag name. It is stored lowercased, so "Home" and "home" are the same tag.
 * @pattern ^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$
 */
export type TagName = string;

export interface ShoppingListCreateRequest {
  /**
   * @minLength 3
   * @maxLength 128
   * @example "Weekend shopping"
   */
  title: string;
  /**
   * Markdown. Left out, the list has none.
   * @maxLength 21845
   * @example "For the barbecue on Saturday."
   */
  description?: string;
  /**
   * Tags to put on the list. Duplicates (ignoring case) are merged.
   * @maxItems 10
   * @example ["groceries","weekend"]
   */
  tags?: TagName[];
}

/** A user a shopping list is assigned to, with their role on it and who assigned them. */
export interface ShoppingListAssignment {
  /** @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e" */
  userUuid: string;
  /** @example "bob" */
  username: string;
  /**
   * The assignee's display name, or null if they have not set one.
   * @example "Bob"
   */
  displayName: string | null;
  /**
   * The assignee's role on the list, not their global role.
   * @example "USER"
   */
  role: "USER" | "MOD" | "ADMIN";
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  assignedAt: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  assignedByUuid: string;
  /** @example "alice" */
  assignedByUsername: string;
  /**
   * The display name of whoever assigned the user, or null if they have not set one.
   * @example "Alice"
   */
  assignedByDisplayName: string | null;
}

/** Changes to a shopping list. Fields left out stay as they are. */
export interface ShoppingListUpdateRequest {
  /**
   * @minLength 3
   * @maxLength 128
   * @example "Saturday shopping"
   */
  title?: string;
  /**
   * Markdown; an empty string removes it.
   * @maxLength 21845
   * @example "For the barbecue."
   */
  description?: string;
  /**
   * The list's new tags, replacing all current ones. An empty list removes them all.
   * Duplicates (ignoring case) are merged.
   * @maxItems 10
   * @example ["groceries"]
   */
  tags?: TagName[];
  /**
   * The list's `version` the changes were made to. If the list has another version by now,
   * someone else changed it, and nothing is saved (409). Leave it out to save regardless.
   * @format int32
   * @min 1
   * @example 2
   */
  expectedVersion?: number;
}

/** A shopping list's new currency. */
export interface ShoppingListCurrencyRequest {
  /**
   * @pattern ^[A-Z]{3}$
   * @example "EUR"
   */
  currency: string;
}

export interface ShoppingListOnUserCreateRequest {
  /**
   * @pattern ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$
   * @example "0b6e2f8a-5d1c-4f3e-9a7b-2c8d4e6f1a3b"
   */
  listUuid: string;
  /**
   * @pattern ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$
   * @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e"
   */
  userUuid: string;
  /**
   * The assignee's role on the list. Defaults to USER. Only the list's ADMINs can assign MOD
   * or ADMIN.
   * @example "USER"
   */
  role?: "USER" | "MOD" | "ADMIN";
}

/** A category that products and shopping list items are grouped by, such as Dairy. */
export interface ShoppingCategory {
  /** @example "7c9e6679-7425-40de-944b-e07fc1f90ae7" */
  uuid: string;
  /** @example "Dairy" */
  name: string;
  /**
   * The icon it shows; null if it has none.
   * @example "DAIRY"
   */
  icon: CategoryIcon | null;
}

/** A new category. */
export interface ShoppingCategoryRequest {
  /**
   * Stored trimmed. Unique ignoring case and accents.
   * @minLength 1
   * @maxLength 64
   * @example "Dairy"
   */
  name: string;
  /**
   * The icon it shows. Left out, it has none.
   * @example "DAIRY"
   */
  icon?: CategoryIcon;
}

/** The categories' new order. */
export interface ShoppingCategoryOrderRequest {
  /**
   * The uuid of every category, each once, in the order lists should show them.
   * @example ["7c9e6679-7425-40de-944b-e07fc1f90ae7","16fd2706-8baf-433b-82eb-8c7fada847da"]
   */
  uuids: string[];
}

/** Changes to a category. Fields left out stay as they are. */
export interface ShoppingCategoryUpdateRequest {
  /**
   * Stored trimmed. Unique ignoring case and accents.
   * @minLength 1
   * @maxLength 64
   * @example "Dairy"
   */
  name?: string;
  /**
   * The icon it shows; null for none.
   * @example "DAIRY"
   */
  icon?: CategoryIcon | null;
}

/** The settings of the whole system. Anyone may read them; only admins change them. */
export interface SystemSettings {
  /**
   * Whether `POST /auth/register` creates accounts. When it doesn't, it answers 403.
   * @example true
   */
  registrationEnabled: boolean;
  /**
   * Whether new accounts must confirm their email address with a code before they can log in
   * (see `POST /auth/verify-email`).
   * @example false
   */
  emailVerificationRequired: boolean;
}

/** Changes system settings. Settings left out stay as they are. */
export interface SystemSettingsUpdateRequest {
  /**
   * Whether `POST /auth/register` creates accounts.
   * @example false
   */
  registrationEnabled?: boolean;
  /**
   * Whether new accounts must confirm their email address. Turning it off confirms the accounts
   * still waiting for their code, so they can log in.
   * @example true
   */
  emailVerificationRequired?: boolean;
}

/** A product to pick for a shopping list: one everyone has (SYSTEM), or one of your own (CUSTOM). */
export interface Product {
  /** @example "550e8400-e29b-41d4-a716-446655440000" */
  uuid: string;
  /** @example "Milk" */
  name: string;
  /**
   * The category the product goes in by default; null if it has none.
   * @example "7c9e6679-7425-40de-944b-e07fc1f90ae7"
   */
  categoryUuid: string | null;
  /**
   * The unit an item picked from it starts with.
   * @example "L"
   */
  unit: ItemUnit;
  /**
   * Its variants, such as sizes, in the order they are offered; empty for none.
   * @example ["35 l","60 l","120 l"]
   */
  variants: string[];
  /**
   * The variant offered first when it is picked: one of `variants`, or null for none.
   * @example "60 l"
   */
  defaultVariant: string | null;
  /** @example "SYSTEM" */
  source: "SYSTEM" | "CUSTOM";
}

/**
 * One of a product's variants, such as a size (60 l). Stored trimmed and in NFC.
 * @minLength 1
 * @maxLength 32
 */
export type VariantLabel = string;

/** A new product. */
export interface ProductCreateRequest {
  /**
   * Stored trimmed. Unique ignoring case and accents: among the SYSTEM products, or among yours.
   * @minLength 1
   * @maxLength 64
   * @example "Oat milk"
   */
  name: string;
  /**
   * The category the product goes in by default. Left out, it has none.
   * @example "7c9e6679-7425-40de-944b-e07fc1f90ae7"
   */
  categoryUuid?: string;
  /**
   * The unit an item picked from it starts with. Left out, PIECE.
   * @example "L"
   */
  unit?: ItemUnit;
  /**
   * Its variants, such as sizes, in the order they are offered. Duplicates (ignoring case) are
   * merged. Left out, none.
   * @maxItems 20
   * @example ["35 l","60 l","120 l"]
   */
  variants?: VariantLabel[];
  /**
   * The variant offered first when it is picked: one of `variants`. Left out, none.
   * @example "60 l"
   */
  defaultVariant?: VariantLabel;
  /**
   * SYSTEM for everyone, which needs the global role MOD or ADMIN; CUSTOM for only you.
   * @example "CUSTOM"
   */
  source: "SYSTEM" | "CUSTOM";
}

/** Changes to a product. Fields left out stay as they are. */
export interface ProductUpdateRequest {
  /**
   * Stored trimmed. Unique ignoring case and accents: among the SYSTEM products, or among yours.
   * @minLength 1
   * @maxLength 64
   * @example "Oat drink"
   */
  name?: string;
  /**
   * The category the product goes in by default; null for none.
   * @example null
   */
  categoryUuid?: string | null;
  /**
   * The unit an item picked from it starts with.
   * @example "KG"
   */
  unit?: ItemUnit;
  /**
   * Replaces its variants. Duplicates (ignoring case) are merged, and a default that isn't among
   * them any more is removed.
   * @maxItems 20
   * @example ["35 l","60 l","80 l","120 l"]
   */
  variants?: VariantLabel[];
  /**
   * The variant offered first when it is picked: one of its variants; null for none.
   * @example "80 l"
   */
  defaultVariant?: VariantLabel | null;
}

export interface Memo {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  uuid: string;
  /** @example "My first memo" */
  title: string;
  /** @example "This is the content of my first memo." */
  content: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  authorUuid: string;
  /** @example "alice" */
  authorUsername: string;
  /**
   * The author's display name, or null if they have not set one.
   * @example "Alice"
   */
  authorDisplayName: string | null;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  createdAt: string;
  /**
   * When the memo was last edited; its creation time if it never was.
   * @format date-time
   * @example "2024-01-02T00:00:00.000Z"
   */
  updatedAt: string;
  /**
   * Who last edited the memo; null if no one has, or their account was deleted since.
   * @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e"
   */
  updatedByUuid: string | null;
  /**
   * The last editor's username; null like `updatedByUuid`.
   * @example "bob"
   */
  updatedByUsername: string | null;
  /**
   * The last editor's display name; null if they have not set one, or like `updatedByUuid`.
   * @example "Bob"
   */
  updatedByDisplayName: string | null;
  /**
   * Starts at 1 and goes up with every edit. Send it back as `expectedVersion` when saving
   * an edit, so the save is refused if someone else changed the memo meanwhile.
   * @format double
   * @example 2
   */
  version: number;
  /**
   * The memo's tags, lowercased and sorted.
   * @example ["groceries","home"]
   */
  tags: string[];
}

export interface MemoOnUser {
  /** @example "123e4567-e89b-12d3-a456-426614174000" */
  memoUuid: string;
  /** @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e" */
  userUuid: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  assignedByUuid: string;
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  assignedAt: string;
  /** @example "USER" */
  role: "USER" | "MOD" | "ADMIN";
  memo?: Memo;
}

/** A page of the memos assigned to you, newest first. */
export interface MemoPage {
  items: MemoOnUser[];
  /**
   * Pass it as `cursor` to get the next page; null on the last page. It is opaque: send it
   * back unchanged, and don't build or read it, as its format may change.
   * @example "eyJzIjoibmV3ZXN0IiwiYyI6IjIwMjQtMDEtMDFUMDA6MDA6MDAuMDAwWiIsInUiOiIxMjNlNDU2Ny1lODliLTEyZDMtYTQ1Ni00MjY2MTQxNzQwMDAifQ"
   */
  nextCursor: string | null;
}

export interface MemoCreateRequest {
  /**
   * @minLength 3
   * @maxLength 128
   * @example "My first memo"
   */
  title: string;
  /**
   * @minLength 3
   * @maxLength 21845
   * @example "This is the content of my first memo."
   */
  content: string;
  /**
   * Tags to put on the memo. Duplicates (ignoring case) are merged.
   * @maxItems 10
   * @example ["groceries","home"]
   */
  tags?: TagName[];
}

/** A user a memo is assigned to, with their role on it and who assigned them. */
export interface MemoAssignment {
  /** @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e" */
  userUuid: string;
  /** @example "bob" */
  username: string;
  /**
   * The assignee's display name, or null if they have not set one.
   * @example "Bob"
   */
  displayName: string | null;
  /**
   * The assignee's role on the memo, not their global role.
   * @example "USER"
   */
  role: "USER" | "MOD" | "ADMIN";
  /**
   * @format date-time
   * @example "2024-01-01T00:00:00.000Z"
   */
  assignedAt: string;
  /** @example "5f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" */
  assignedByUuid: string;
  /** @example "alice" */
  assignedByUsername: string;
  /**
   * The display name of whoever assigned the user, or null if they have not set one.
   * @example "Alice"
   */
  assignedByDisplayName: string | null;
}

/** Changes to a memo. Fields left out stay as they are. */
export interface MemoUpdateRequest {
  /**
   * @minLength 3
   * @maxLength 128
   * @example "My edited memo"
   */
  title?: string;
  /**
   * @minLength 3
   * @maxLength 21845
   * @example "This is the edited content of my memo."
   */
  content?: string;
  /**
   * The memo's new tags, replacing all current ones. An empty list removes them all.
   * Duplicates (ignoring case) are merged.
   * @maxItems 10
   * @example ["groceries","home"]
   */
  tags?: TagName[];
  /**
   * The memo's `version` the changes were made to. If the memo has another version by now,
   * someone else changed it, and nothing is saved (409). Leave it out to save regardless.
   * @format int32
   * @min 1
   * @example 2
   */
  expectedVersion?: number;
}

export interface MemoOnUserCreateRequest {
  /**
   * @pattern ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$
   * @example "123e4567-e89b-12d3-a456-426614174000"
   */
  memoUuid: string;
  /**
   * @pattern ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$
   * @example "9b2d7c1e-4f3a-4b6c-9d8e-7f6a5b4c3d2e"
   */
  userUuid: string;
  /**
   * The assignee's role on the memo. Defaults to USER. Only the memo's ADMINs can
   * assign MOD or ADMIN.
   * @example "USER"
   */
  role?: "USER" | "MOD" | "ADMIN";
}

export interface RegisterRequest {
  /**
   * @minLength 3
   * @maxLength 64
   * @example "newuser"
   */
  username: string;
  /**
   * At most 72 bytes, with a lowercase and an uppercase letter, a digit and a symbol, and
   * neither the username nor the email address's local part in it. A common password with digits
   * and symbols added (422 `PASSWORD_TOO_COMMON`), or one found in a known data breach (422
   * `PASSWORD_BREACHED`), is refused.
   * @minLength 12
   * @maxLength 72
   * @example "Correct-Horse-7"
   */
  password: string;
  /**
   * @format email
   * @maxLength 128
   * @pattern ^(.+)@(.+)\.(.+)$
   * @example "user@example.com"
   */
  email: string;
  /**
   * @maxLength 64
   * @example "John Doe"
   */
  displayName?: string | null;
  /**
   * The language of the email with the code, when an admin requires email addresses to be
   * confirmed; English unless given.
   * @example "pl"
   */
  language?: EmailLanguage;
}

export interface AuthResponse {
  /** @example "eyJhbGciOiJI..." */
  accessToken: string;
  /**
   * @format double
   * @example 1772719299
   */
  accessTokenExpiresOn: number;
  /**
   * @format double
   * @example 1773324099
   */
  refreshTokenExpiresOn: number;
}

export interface LoginRequest {
  /**
   * @minLength 1
   * @maxLength 64
   * @example "admin"
   */
  username: string;
  /**
   * @minLength 1
   * @maxLength 72
   * @example "admin"
   */
  password: string;
}

/** Confirms the email address of a new account with the code emailed to it, and logs in. */
export interface VerifyEmailRequest {
  /**
   * @minLength 1
   * @maxLength 64
   * @example "admin"
   */
  username: string;
  /**
   * @minLength 1
   * @maxLength 72
   * @example "admin"
   */
  password: string;
  /**
   * The code from the email.
   * @pattern ^\d{8}$
   * @example "12345678"
   */
  code: string;
}

/** Emails a new code to an account whose address isn't confirmed yet. */
export interface ResendVerificationRequest {
  /**
   * @minLength 1
   * @maxLength 64
   * @example "admin"
   */
  username: string;
  /**
   * @minLength 1
   * @maxLength 72
   * @example "admin"
   */
  password: string;
  /**
   * The language of the email; English unless given.
   * @example "pl"
   */
  language?: EmailLanguage;
}

/** Changes your password. */
export interface ChangePasswordRequest {
  /**
   * Your current password.
   * @minLength 1
   * @maxLength 72
   * @example "Correct-Horse-7"
   */
  currentPassword: string;
  /**
   * The new password, with the same rules as at registration.
   * @minLength 12
   * @maxLength 72
   * @example "Battery-Staple-9"
   */
  newPassword: string;
  /**
   * Whether every other device is signed out: true unless given. The login whose refresh token
   * cookie comes with the request stays signed in.
   * @example true
   */
  signOutOtherDevices?: boolean;
  /**
   * The language of the email that tells the account about the change; English unless given.
   * @example "pl"
   */
  language?: EmailLanguage;
}

export type QueryParamsType = Record<string | number, any>;
export type ResponseFormat = keyof Omit<Body, "body" | "bodyUsed">;

export interface FullRequestParams extends Omit<RequestInit, "body"> {
  /** set parameter to `true` for call `securityWorker` for this request */
  secure?: boolean;
  /** request path */
  path: string;
  /** content type of request body */
  type?: ContentType;
  /** query params */
  query?: QueryParamsType;
  /** format of response (i.e. response.json() -> format: "json") */
  format?: ResponseFormat;
  /** request body */
  body?: unknown;
  /** base url */
  baseUrl?: string;
  /** request cancellation token */
  cancelToken?: CancelToken;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown> {
  baseUrl?: string;
  baseApiParams?: Omit<RequestParams, "baseUrl" | "cancelToken" | "signal">;
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<RequestParams | void> | RequestParams | void;
  customFetch?: typeof fetch;
}

export interface HttpResponse<D extends unknown, E extends unknown = unknown>
  extends Response {
  data: D;
  error: E;
}

type CancelToken = Symbol | string | number;

export type ContentType =
  | "application/json"
  | "application/vnd.api+json"
  | "multipart/form-data"
  | "application/x-www-form-urlencoded"
  | "text/plain";

export class HttpClient<SecurityDataType = unknown> {
  public baseUrl: string = "/";
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private abortControllers = new Map<CancelToken, AbortController>();
  private customFetch = (...fetchParams: Parameters<typeof fetch>) =>
    fetch(...fetchParams);

  private baseApiParams: RequestParams = {
    credentials: "same-origin",
    headers: {},
    redirect: "follow",
    referrerPolicy: "no-referrer",
  };

  constructor(apiConfig: ApiConfig<SecurityDataType> = {}) {
    Object.assign(this, apiConfig);
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected encodeQueryParam(key: string, value: any) {
    const encodedKey = encodeURIComponent(key);
    return `${encodedKey}=${encodeURIComponent(typeof value === "number" ? value : `${value}`)}`;
  }

  protected addQueryParam(query: QueryParamsType, key: string) {
    return this.encodeQueryParam(key, query[key]);
  }

  protected addArrayQueryParam(query: QueryParamsType, key: string) {
    const value = query[key];
    return value.map((v: any) => this.encodeQueryParam(key, v)).join("&");
  }

  protected toQueryString(rawQuery?: QueryParamsType): string {
    const query = rawQuery || {};
    const keys = Object.keys(query).filter(
      (key) => "undefined" !== typeof query[key],
    );
    return keys
      .map((key) =>
        Array.isArray(query[key])
          ? this.addArrayQueryParam(query, key)
          : this.addQueryParam(query, key),
      )
      .join("&");
  }

  protected addQueryParams(rawQuery?: QueryParamsType): string {
    const queryString = this.toQueryString(rawQuery);
    return queryString ? `?${queryString}` : "";
  }

  private contentFormatters: Record<ContentType, (input: any) => any> = {
    ["application/json"]: (input: any) =>
      input !== null && (typeof input === "object" || typeof input === "string")
        ? JSON.stringify(input)
        : input,
    ["application/vnd.api+json"]: (input: any) =>
      input !== null && (typeof input === "object" || typeof input === "string")
        ? JSON.stringify(input)
        : input,
    ["text/plain"]: (input: any) =>
      input !== null && typeof input !== "string"
        ? JSON.stringify(input)
        : input,
    ["multipart/form-data"]: (input: any) => {
      if (input instanceof FormData) {
        return input;
      }

      return Object.keys(input || {}).reduce((formData, key) => {
        const property = input[key];
        formData.append(
          key,
          property instanceof Blob
            ? property
            : typeof property === "object" && property !== null
              ? JSON.stringify(property)
              : `${property}`,
        );
        return formData;
      }, new FormData());
    },
    ["application/x-www-form-urlencoded"]: (input: any) =>
      this.toQueryString(input),
  };

  protected mergeRequestParams(
    params1: RequestParams,
    params2?: RequestParams,
  ): RequestParams {
    return {
      ...this.baseApiParams,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...(this.baseApiParams.headers || {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected createAbortSignal = (
    cancelToken: CancelToken,
  ): AbortSignal | undefined => {
    if (this.abortControllers.has(cancelToken)) {
      const abortController = this.abortControllers.get(cancelToken);
      if (abortController) {
        return abortController.signal;
      }
      return void 0;
    }

    const abortController = new AbortController();
    this.abortControllers.set(cancelToken, abortController);
    return abortController.signal;
  };

  public abortRequest = (cancelToken: CancelToken) => {
    const abortController = this.abortControllers.get(cancelToken);

    if (abortController) {
      abortController.abort();
      this.abortControllers.delete(cancelToken);
    }
  };

  public request = async <T = any, E = any>({
    body,
    secure,
    path,
    type,
    query,
    format,
    baseUrl,
    cancelToken,
    ...params
  }: FullRequestParams): Promise<HttpResponse<T, E>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.baseApiParams.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const queryString = query && this.toQueryString(query);
    const payloadFormatter = this.contentFormatters[type || "application/json"];
    const responseFormat = format || requestParams.format;

    return this.customFetch(
      `${baseUrl || this.baseUrl || ""}${path}${queryString ? `?${queryString}` : ""}`,
      {
        ...requestParams,
        headers: {
          ...(requestParams.headers || {}),
          ...(type && type !== "multipart/form-data"
            ? { "Content-Type": type }
            : {}),
        },
        signal:
          (cancelToken
            ? this.createAbortSignal(cancelToken)
            : requestParams.signal) || null,
        body:
          typeof body === "undefined" || body === null
            ? null
            : payloadFormatter(body),
      },
    ).then(async (response) => {
      const r = response as HttpResponse<T, E>;
      r.data = null as unknown as T;
      r.error = null as unknown as E;

      const responseToParse = responseFormat ? response.clone() : response;
      const data = !responseFormat
        ? r
        : await responseToParse[responseFormat]()
            .then((data) => {
              if (r.ok) {
                r.data = data;
              } else {
                r.error = data;
              }
              return r;
            })
            .catch((e) => {
              r.error = e;
              return r;
            });

      if (cancelToken) {
        this.abortControllers.delete(cancelToken);
      }

      if (!response.ok) throw data;
      return data;
    });
  };
}

/**
 * @title memotag-api
 * @version 1.0.0
 * @license MIT
 * @baseUrl /
 * @contact lucasdee
 *
 * The REST API behind Memotag: memos written in markdown, tagged, and shared between users with a role per memo. Node.js, TypeScript, Express, Prisma (MySQL) and tsoa for OpenAPI.
 */
export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  users = {
    /**
     * @description Lists other users, ordered by username, for example to pick whom to assign a memo to. Only uuid, username and display name are returned. You are never in the list.
     *
     * @tags Users
     * @name SearchUsers
     * @request GET:/users
     * @secure
     */
    searchUsers: (
      query?: {
        /**
         * Only users whose username or display name contains this, ignoring case.
         * @minLength 1
         * @maxLength 64
         */
        search?: string;
        /**
         * How many users to return, 20 by default.
         * @format int32
         * @min 1
         * @max 50
         */
        limit?: number;
        /**
         * How many users to skip, for paging.
         * @format int32
         * @min 0
         */
        offset?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<UserSummary[], any>({
        path: `/users`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Lists users with their global roles, ordered by username, for managing the roles. Without `search`, only the users whose role is MOD or ADMIN, you included. Only global ADMINs can do this.
     *
     * @tags Users
     * @name ListUserRoles
     * @request GET:/users/roles
     * @secure
     */
    listUserRoles: (
      query?: {
        /**
         * Any user whose username or display name contains this, ignoring case and accents.
         * @minLength 1
         * @maxLength 64
         */
        search?: string;
        /**
         * How many users to return, 20 by default.
         * @format int32
         * @min 1
         * @max 50
         */
        limit?: number;
        /**
         * How many users to skip, for paging.
         * @format int32
         * @min 0
         */
        offset?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<UserWithRole[], ErrorResponse>({
        path: `/users/roles`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Gives a user another global role, and returns the user with it. It takes effect at once, without logging in again. Only global ADMINs can do this, also to themselves, but the last ADMIN can't be given another role.
     *
     * @tags Users
     * @name SetUserRole
     * @request PUT:/users/{userUuid}/role
     * @secure
     */
    setUserRole: (
      userUuid: string,
      data: UserRoleUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<UserWithRole, ErrorResponse>({
        path: `/users/${userUuid}/role`,
        method: "PUT",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Users
     * @name GetProfile
     * @request GET:/users/me
     * @secure
     */
    getProfile: (params: RequestParams = {}) =>
      this.request<User, ErrorResponse>({
        path: `/users/me`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Changes your display name or the currency your new shopping lists are in. A currency the server doesn't know is 422, like one that isn't three capitals.
     *
     * @tags Users
     * @name UpdateProfile
     * @request PATCH:/users/me
     * @secure
     */
    updateProfile: (data: UserUpdateRequest, params: RequestParams = {}) =>
      this.request<User, ErrorResponse>({
        path: `/users/me`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes your account, after checking your password. With it go the memos and shopping lists you wrote (for everyone they are assigned to), the assignments you made to other users' memos and lists, your own assignments to them, your own products, and all your sessions. Tags stay. This can't be undone. Access tokens already issued stay valid until they expire, but no longer find the account.
     *
     * @tags Users
     * @name DeleteAccount
     * @request DELETE:/users/me
     * @secure
     */
    deleteAccount: (data: DeleteAccountRequest, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/users/me`,
        method: "DELETE",
        body: data,
        secure: true,
        type: "application/json",
        ...params,
      }),

    /**
     * @description Returns how many memos and shopping lists are assigned to you, and the 5 of each that were edited last, by anyone, last edited first.
     *
     * @tags Users
     * @name GetOverview
     * @request GET:/users/me/overview
     * @secure
     */
    getOverview: (params: RequestParams = {}) =>
      this.request<Overview, any>({
        path: `/users/me/overview`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),
  };
  tags = {
    /**
     * @description Lists the tags on memos assigned to you, sorted by name, with how many of them carry each.
     *
     * @tags Tags
     * @name ListMyTags
     * @request GET:/tags
     * @secure
     */
    listMyTags: (params: RequestParams = {}) =>
      this.request<TagCount[], any>({
        path: `/tags`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Lists the tags on shopping lists assigned to you, sorted by name, with how many of them carry each.
     *
     * @tags Tags
     * @name ListMyShoppingListTags
     * @request GET:/tags/shopping-lists
     * @secure
     */
    listMyShoppingListTags: (params: RequestParams = {}) =>
      this.request<ShoppingListTagCount[], any>({
        path: `/tags/shopping-lists`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),
  };
  shoppingLists = {
    /**
     * @description Lists a shopping list's items, oldest first. Anyone with access to the list can do this.
     *
     * @tags Shopping lists
     * @name ListItems
     * @request GET:/shopping-lists/{listUuid}/items
     * @secure
     */
    listItems: (listUuid: string, params: RequestParams = {}) =>
      this.request<ShoppingListItem[], ErrorResponse>({
        path: `/shopping-lists/${listUuid}/items`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Adds an item to a shopping list: typed in, or picked from a product (`productUuid`, with the product's name, category and unit sent too). Only the list's author, ADMINs and MODs can do this, and a list has at most 200 items.
     *
     * @tags Shopping lists
     * @name AddItem
     * @request POST:/shopping-lists/{listUuid}/items
     * @secure
     */
    addItem: (
      listUuid: string,
      data: ShoppingListItemCreateRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingListItem, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/items`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Changes an item's name, description, quantity, unit, unit price or category; null removes an optional one. Only the list's author, ADMINs and MODs can do this. The last change wins.
     *
     * @tags Shopping lists
     * @name UpdateItem
     * @request PATCH:/shopping-lists/{listUuid}/items/{itemUuid}
     * @secure
     */
    updateItem: (
      listUuid: string,
      itemUuid: string,
      data: ShoppingListItemUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingListItem, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/items/${itemUuid}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes an item. Only the list's author, ADMINs and MODs can do this.
     *
     * @tags Shopping lists
     * @name DeleteItem
     * @request DELETE:/shopping-lists/{listUuid}/items/{itemUuid}
     * @secure
     */
    deleteItem: (
      listUuid: string,
      itemUuid: string,
      params: RequestParams = {},
    ) =>
      this.request<void, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/items/${itemUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Checks or unchecks an item, which anyone with access to the list can do. It sets the state sent, so checking an item twice changes nothing and keeps who checked it first.
     *
     * @tags Shopping lists
     * @name SetChecked
     * @request PUT:/shopping-lists/{listUuid}/items/{itemUuid}/checked
     * @secure
     */
    setChecked: (
      listUuid: string,
      itemUuid: string,
      data: ShoppingListItemCheckRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingListItem, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/items/${itemUuid}/checked`,
        method: "PUT",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Lists the shopping lists assigned to you, newest first, one page at a time, optionally filtered by tags and title. For the next page, pass the response's `nextCursor` back as `cursor`, with the same filters.
     *
     * @tags Shopping lists
     * @name ListMyLists
     * @request GET:/shopping-lists
     * @secure
     */
    listMyLists: (
      query?: {
        /**
         * Only lists with these tags. Repeat the parameter for several: `?tags=a&tags=b`.
         * @maxItems 10
         */
        tags?: TagName[];
        /** `all` (the default): lists carrying every given tag. `any`: lists carrying at least one. */
        match?: "all" | "any";
        /**
         * Only lists whose title, or the name of one of their items, contains this, ignoring case and accents.
         * @minLength 1
         * @maxLength 128
         */
        q?: string;
        /**
         * How many lists to return, 20 by default.
         * @format int32
         * @min 1
         * @max 50
         */
        limit?: number;
        /**
         * Where the page starts: the previous page's `nextCursor`, unchanged.
         * @maxLength 256
         */
        cursor?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<ShoppingListPage, any>({
        path: `/shopping-lists`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Creates a shopping list; you are its author and its ADMIN.
     *
     * @tags Shopping lists
     * @name CreateList
     * @request POST:/shopping-lists/create
     * @secure
     */
    createList: (data: ShoppingListCreateRequest, params: RequestParams = {}) =>
      this.request<ShoppingList, any>({
        path: `/shopping-lists/create`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Returns your assignment to a shopping list, with the list.
     *
     * @tags Shopping lists
     * @name GetList
     * @request GET:/shopping-lists/{listUuid}
     * @secure
     */
    getList: (listUuid: string, params: RequestParams = {}) =>
      this.request<ShoppingListOnUser, ErrorResponse>({
        path: `/shopping-lists/${listUuid}`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Changes a shopping list's title, description and tags, and raises its version. Fields left out stay as they are. Only the list's author, ADMINs and MODs can do this. With `expectedVersion`, the changes are only saved while the list still has that version.
     *
     * @tags Shopping lists
     * @name UpdateList
     * @request PATCH:/shopping-lists/{listUuid}
     * @secure
     */
    updateList: (
      listUuid: string,
      data: ShoppingListUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingList, ErrorResponse>({
        path: `/shopping-lists/${listUuid}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes a shopping list for everyone it is assigned to, with its assignments and tag links. Only the list's author and ADMINs can do this.
     *
     * @tags Shopping lists
     * @name DeleteList
     * @request DELETE:/shopping-lists/{listUuid}
     * @secure
     */
    deleteList: (listUuid: string, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/shopping-lists/${listUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Lists everyone a shopping list is assigned to, with their role on it and who assigned them, oldest assignment first. Anyone with access to the list can do this.
     *
     * @tags Shopping lists
     * @name ListAssignments
     * @request GET:/shopping-lists/{listUuid}/assignments
     * @secure
     */
    listAssignments: (listUuid: string, params: RequestParams = {}) =>
      this.request<ShoppingListAssignment[], ErrorResponse>({
        path: `/shopping-lists/${listUuid}/assignments`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Removes a user's assignment to a shopping list, with the same rules as for memos: anyone can remove their own (leave the list), and the ones they made if their role is at least as high as the assignee's. ADMINs can remove any, MODs those with the USER role. The author's assignment can't be removed.
     *
     * @tags Shopping lists
     * @name RemoveAssignment
     * @request DELETE:/shopping-lists/{listUuid}/assignments/{userUuid}
     * @secure
     */
    removeAssignment: (
      listUuid: string,
      userUuid: string,
      params: RequestParams = {},
    ) =>
      this.request<void, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/assignments/${userUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Sets the currency of a shopping list's prices, while none of its items has a price: prices are kept in the currency's minor unit, so they would change their worth. Setting the currency it has always succeeds. Only the list's author, ADMINs and MODs can do this. It doesn't raise the list's version, so it never blocks an edit of the title.
     *
     * @tags Shopping lists
     * @name SetCurrency
     * @request PUT:/shopping-lists/{listUuid}/currency
     * @secure
     */
    setCurrency: (
      listUuid: string,
      data: ShoppingListCurrencyRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingList, ErrorResponse>({
        path: `/shopping-lists/${listUuid}/currency`,
        method: "PUT",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Assigns a shopping list to another user. The list's ADMINs can assign any role, its MODs only USER.
     *
     * @tags Shopping lists
     * @name AssignList
     * @request POST:/shopping-lists/assign
     * @secure
     */
    assignList: (
      data: ShoppingListOnUserCreateRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingListOnUser, ErrorResponse>({
        path: `/shopping-lists/assign`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),
  };
  shoppingCategories = {
    /**
     * @description Lists every category, in the order MODs gave them. Any signed-in user can do this.
     *
     * @tags Shopping catalog
     * @name ListCategories
     * @request GET:/shopping-categories
     * @secure
     */
    listCategories: (params: RequestParams = {}) =>
      this.request<ShoppingCategory[], any>({
        path: `/shopping-categories`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Adds a category after all the others. Only global MODs and ADMINs can do this.
     *
     * @tags Shopping catalog
     * @name CreateCategory
     * @request POST:/shopping-categories
     * @secure
     */
    createCategory: (
      data: ShoppingCategoryRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingCategory, ErrorResponse>({
        path: `/shopping-categories`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Puts the categories in a new order and returns them in it. `uuids` must name every category once; if one was added or deleted meanwhile, nothing changes (409). Only global MODs and ADMINs can do this.
     *
     * @tags Shopping catalog
     * @name ReorderCategories
     * @request PUT:/shopping-categories/order
     * @secure
     */
    reorderCategories: (
      data: ShoppingCategoryOrderRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingCategory[], ErrorResponse>({
        path: `/shopping-categories/order`,
        method: "PUT",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Changes a category's name or icon; fields left out stay as they are. Only global MODs and ADMINs can do this.
     *
     * @tags Shopping catalog
     * @name UpdateCategory
     * @request PATCH:/shopping-categories/{categoryUuid}
     * @secure
     */
    updateCategory: (
      categoryUuid: string,
      data: ShoppingCategoryUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<ShoppingCategory, ErrorResponse>({
        path: `/shopping-categories/${categoryUuid}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes a category. Its products stay, without a category. Only global MODs and ADMINs can do this.
     *
     * @tags Shopping catalog
     * @name DeleteCategory
     * @request DELETE:/shopping-categories/{categoryUuid}
     * @secure
     */
    deleteCategory: (categoryUuid: string, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/shopping-categories/${categoryUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),
  };
  settings = {
    /**
     * @description Returns the system settings. Needs no access token, so that clients can tell before anyone logs in whether registration is open.
     *
     * @tags Settings
     * @name GetSettings
     * @request GET:/settings
     */
    getSettings: (params: RequestParams = {}) =>
      this.request<SystemSettings, any>({
        path: `/settings`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * @description Changes the system settings and returns them all. Settings left out stay as they are. Only users whose global role is ADMIN can do this.
     *
     * @tags Settings
     * @name UpdateSettings
     * @request PATCH:/settings
     * @secure
     */
    updateSettings: (
      data: SystemSettingsUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<SystemSettings, ErrorResponse>({
        path: `/settings`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),
  };
  products = {
    /**
     * @description Lists products by name, SYSTEM before CUSTOM for equal names: the SYSTEM products and your own, or only one of them. Nobody else's CUSTOM products are ever listed.
     *
     * @tags Shopping catalog
     * @name SearchProducts
     * @request GET:/products
     * @secure
     */
    searchProducts: (
      query?: {
        /**
         * Only products whose name contains this, ignoring case and accents.
         * @minLength 1
         * @maxLength 64
         */
        search?: string;
        /** `all` (the default), `system` or `mine`. */
        source?: "all" | "system" | "mine";
        /**
         * How many products to return, 20 by default.
         * @format int32
         * @min 1
         * @max 50
         */
        limit?: number;
        /**
         * How many products to skip, for paging.
         * @format int32
         * @min 0
         */
        offset?: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<Product[], any>({
        path: `/products`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Adds a product: SYSTEM for everyone, which only global MODs and ADMINs can do, or CUSTOM for only you.
     *
     * @tags Shopping catalog
     * @name CreateProduct
     * @request POST:/products
     * @secure
     */
    createProduct: (data: ProductCreateRequest, params: RequestParams = {}) =>
      this.request<Product, ErrorResponse>({
        path: `/products`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Changes a product's name, category, unit or variants: a SYSTEM product if you are a global MOD or ADMIN, or one of your own. Anyone else's CUSTOM product is answered like one that doesn't exist (404).
     *
     * @tags Shopping catalog
     * @name UpdateProduct
     * @request PATCH:/products/{productUuid}
     * @secure
     */
    updateProduct: (
      productUuid: string,
      data: ProductUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<Product, ErrorResponse>({
        path: `/products/${productUuid}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes a product, with the same rights as changing it.
     *
     * @tags Shopping catalog
     * @name DeleteProduct
     * @request DELETE:/products/{productUuid}
     * @secure
     */
    deleteProduct: (productUuid: string, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/products/${productUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),
  };
  memos = {
    /**
     * @description Lists the memos assigned to you, newest first, one page at a time, optionally filtered by tags and title. For the next page, pass the response's `nextCursor` back as `cursor`, with the same filters.
     *
     * @tags Memos
     * @name ListMyMemos
     * @request GET:/memos
     * @secure
     */
    listMyMemos: (
      query?: {
        /**
         * Only memos with these tags. Repeat the parameter for several: `?tags=a&tags=b`.
         * @maxItems 10
         */
        tags?: TagName[];
        /** `all` (the default): memos carrying every given tag. `any`: memos carrying at least one. */
        match?: "all" | "any";
        /**
         * Only memos whose title contains this, ignoring case and accents.
         * @minLength 1
         * @maxLength 128
         */
        q?: string;
        /**
         * How many memos to return, 20 by default.
         * @format int32
         * @min 1
         * @max 50
         */
        limit?: number;
        /**
         * Where the page starts: the previous page's `nextCursor`, unchanged.
         * @maxLength 256
         */
        cursor?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<MemoPage, any>({
        path: `/memos`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Memos
     * @name CreateMemo
     * @request POST:/memos/create
     * @secure
     */
    createMemo: (data: MemoCreateRequest, params: RequestParams = {}) =>
      this.request<Memo, any>({
        path: `/memos/create`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Returns your assignment to a memo, with the memo.
     *
     * @tags Memos
     * @name GetMemo
     * @request GET:/memos/{memoUuid}
     * @secure
     */
    getMemo: (memoUuid: string, params: RequestParams = {}) =>
      this.request<MemoOnUser, ErrorResponse>({
        path: `/memos/${memoUuid}`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Changes a memo's title, content and tags, and raises its version. Fields left out stay as they are. Only the memo's author, ADMINs and MODs can do this. With `expectedVersion`, the changes are only saved while the memo still has that version.
     *
     * @tags Memos
     * @name UpdateMemo
     * @request PATCH:/memos/{memoUuid}
     * @secure
     */
    updateMemo: (
      memoUuid: string,
      data: MemoUpdateRequest,
      params: RequestParams = {},
    ) =>
      this.request<Memo, ErrorResponse>({
        path: `/memos/${memoUuid}`,
        method: "PATCH",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Deletes a memo for everyone it is assigned to, with its assignments and tag links. Only the memo's author and ADMINs can do this.
     *
     * @tags Memos
     * @name DeleteMemo
     * @request DELETE:/memos/{memoUuid}
     * @secure
     */
    deleteMemo: (memoUuid: string, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/memos/${memoUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * @description Lists everyone a memo is assigned to, with their role on it and who assigned them, oldest assignment first. Anyone with access to the memo can do this.
     *
     * @tags Memos
     * @name ListMemoAssignments
     * @request GET:/memos/{memoUuid}/assignments
     * @secure
     */
    listMemoAssignments: (memoUuid: string, params: RequestParams = {}) =>
      this.request<MemoAssignment[], ErrorResponse>({
        path: `/memos/${memoUuid}/assignments`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Removes a user's assignment to a memo, so it no longer shows up in their list. Anyone can remove their own (leave the memo), and the ones they made if their role is at least as high as the assignee's. ADMINs can remove any, MODs those with the USER role. The author's assignment can't be removed, not even by the author.
     *
     * @tags Memos
     * @name RemoveMemoAssignment
     * @request DELETE:/memos/{memoUuid}/assignments/{userUuid}
     * @secure
     */
    removeMemoAssignment: (
      memoUuid: string,
      userUuid: string,
      params: RequestParams = {},
    ) =>
      this.request<void, ErrorResponse>({
        path: `/memos/${memoUuid}/assignments/${userUuid}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Memos
     * @name AssignMemoToUser
     * @request POST:/memos/assign
     * @secure
     */
    assignMemoToUser: (
      data: MemoOnUserCreateRequest,
      params: RequestParams = {},
    ) =>
      this.request<MemoOnUser, ErrorResponse>({
        path: `/memos/assign`,
        method: "POST",
        body: data,
        secure: true,
        type: "application/json",
        format: "json",
        ...params,
      }),
  };
  auth = {
    /**
     * No description
     *
     * @tags Auth
     * @name Register
     * @request POST:/auth/register
     */
    register: (data: RegisterRequest, params: RequestParams = {}) =>
      this.request<User, ErrorResponse>({
        path: `/auth/register`,
        method: "POST",
        body: data,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name Login
     * @request POST:/auth/login
     */
    login: (data: LoginRequest, params: RequestParams = {}) =>
      this.request<AuthResponse, ErrorResponse>({
        path: `/auth/login`,
        method: "POST",
        body: data,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Confirms the email address of a new account with the code emailed to it, and logs in like `POST /auth/login`. An account that is already confirmed is just logged in.
     *
     * @tags Auth
     * @name VerifyEmail
     * @request POST:/auth/verify-email
     */
    verifyEmail: (data: VerifyEmailRequest, params: RequestParams = {}) =>
      this.request<AuthResponse, ErrorResponse>({
        path: `/auth/verify-email`,
        method: "POST",
        body: data,
        type: "application/json",
        format: "json",
        ...params,
      }),

    /**
     * @description Emails a new code to an account whose address isn't confirmed yet. Does nothing if it is, or if the last code went out less than a minute ago.
     *
     * @tags Auth
     * @name ResendVerificationCode
     * @request POST:/auth/verify-email/resend
     */
    resendVerificationCode: (
      data: ResendVerificationRequest,
      params: RequestParams = {},
    ) =>
      this.request<void, ErrorResponse>({
        path: `/auth/verify-email/resend`,
        method: "POST",
        body: data,
        type: "application/json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name Refresh
     * @request POST:/auth/refresh
     */
    refresh: (params: RequestParams = {}) =>
      this.request<AuthResponse, ErrorResponse>({
        path: `/auth/refresh`,
        method: "POST",
        format: "json",
        ...params,
      }),

    /**
     * @description Ends the session identified by the refresh token cookie. No access token is needed, so a client whose access token has expired can still log out.
     *
     * @tags Auth
     * @name Logout
     * @request POST:/auth/logout
     */
    logout: (params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/auth/logout`,
        method: "POST",
        ...params,
      }),

    /**
     * @description Changes your password, after checking the current one. The new one follows the same rules as at registration. Unless `signOutOtherDevices` is false, every other device is signed out: the login whose refresh token cookie comes with the request stays, and without the cookie every login ends. Access tokens already issued stay valid until they expire.
     *
     * @tags Auth
     * @name ChangePassword
     * @request PUT:/auth/password
     * @secure
     */
    changePassword: (data: ChangePasswordRequest, params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/auth/password`,
        method: "PUT",
        body: data,
        secure: true,
        type: "application/json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name RevokeExpiredTokens
     * @request POST:/auth/revoke-expired-tokens
     * @secure
     */
    revokeExpiredTokens: (params: RequestParams = {}) =>
      this.request<void, ErrorResponse>({
        path: `/auth/revoke-expired-tokens`,
        method: "POST",
        secure: true,
        ...params,
      }),
  };
}
