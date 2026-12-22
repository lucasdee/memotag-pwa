import { http, HttpResponse } from 'msw';
import { API_URL } from '../config';
import type {
  AuthResponse,
  CategoryIcon,
  ChangePasswordRequest,
  DeleteAccountRequest,
  ErrorCode,
  ErrorResponse,
  LoginRequest,
  Memo,
  MemoAssignment,
  MemoCreateRequest,
  MemoOnUser,
  MemoOnUserCreateRequest,
  MemoUpdateRequest,
  Overview,
  Product,
  ProductCreateRequest,
  ProductUpdateRequest,
  RegisterRequest,
  ResendVerificationRequest,
  Role,
  ShoppingCategory,
  ShoppingCategoryRequest,
  ShoppingCategoryUpdateRequest,
  ShoppingList,
  ShoppingListAssignment,
  ShoppingListCreateRequest,
  ShoppingListCurrencyRequest,
  ShoppingListEntry,
  ShoppingListOnUser,
  ShoppingListOnUserCreateRequest,
  ShoppingListItem,
  ShoppingListItemCreateRequest,
  ShoppingListItemUpdateRequest,
  ShoppingListUpdateRequest,
  SystemSettings,
  SystemSettingsUpdateRequest,
  User,
  UserRoleUpdateRequest,
  UserSummary,
  UserUpdateRequest,
  UserWithRole,
  VerifyEmailRequest,
} from '../api/types';

/** The full URL of an API path, for `http.get(api('/users/me'), ...)`. */
export const api = (path: string) => `${API_URL}${path}`;

/**
 * An error response like the API's: a code, its English message, and the invalid fields
 * of a 422. Use it for overrides that stand for an answer of the API itself.
 */
export const errorResponse = (
  status: number,
  code: ErrorCode,
  message: string,
  details?: ErrorResponse['details'],
) => HttpResponse.json<ErrorResponse>({ code, message, ...(details && { details }) }, { status });

export const TEST_PASSWORD = 'secret123';

export const testUser: User = {
  uuid: '11111111-1111-4111-8111-111111111111',
  username: 'alice',
  email: 'alice@example.com',
  displayName: 'Alice Liddell',
  role: 'USER',
  currency: 'PLN',
  createdAt: '2026-01-15T10:00:00.000Z',
};

export const otherUsers: UserSummary[] = [
  { uuid: '22222222-2222-4222-8222-222222222222', username: 'bob', displayName: 'Bob Builder' },
  { uuid: '33333333-3333-4333-8333-333333333333', username: 'carol', displayName: null },
];

const MINUTE = 60_000;

let issued = 0;

/** An AuthResponse with a fresh token, valid for `minutes`. */
export const authResponse = (minutes = 5): AuthResponse => ({
  accessToken: `access-token-${++issued}`,
  accessTokenExpiresOn: Date.now() + minutes * MINUTE,
  refreshTokenExpiresOn: Date.now() + 7 * 24 * 60 * MINUTE,
});

/**
 * Another user a memo is assigned to, and who assigned them: the signed-in user unless
 * `assignedByUuid` says otherwise.
 */
type MockAssignee = { userUuid: string; role: Role; assignedByUuid?: string };

/**
 * A memo in the fake API: the signed-in user's role on it, and who else it is assigned
 * to. Its author is assigned as ADMIN even when not listed in `assignees`.
 */
export type MockMemo = { memo: Memo; role: Role; assignees: MockAssignee[] };

/** A shopping list in the fake API, like a `MockMemo`, with its items, oldest first. */
export type MockList = {
  list: ShoppingList;
  role: Role;
  assignees: MockAssignee[];
  items: ShoppingListItem[];
};

/** The settings while no admin has changed any, as the API's defaults. */
const DEFAULT_SETTINGS: SystemSettings = {
  registrationEnabled: true,
  emailVerificationRequired: false,
};

/** The code the fake API emails for every account: `verify-email` takes only this one. */
export const VERIFICATION_CODE = '12345678';

/**
 * State of the fake API. `session` stands for a valid refresh-token cookie: while it
 * is set, /auth/refresh succeeds. Tests change it directly, e.g. to start signed in.
 */
export const mockApi = {
  session: false,
  user: { ...testUser } as User,
  password: TEST_PASSWORD,
  /** Access tokens the fake API accepts. */
  validTokens: new Set<string>(),
  /** The signed-in user's memos. */
  memos: [] as MockMemo[],
  /** The signed-in user's shopping lists. */
  lists: [] as MockList[],
  /** Set once `DELETE /users/me` succeeded. */
  accountDeleted: false,
  /** Whether the last password change signed out the other devices; unset before one. */
  signedOutOtherDevices: undefined as boolean | undefined,
  /** The system settings, which only a user with the global role ADMIN may change. */
  settings: { ...DEFAULT_SETTINGS } as SystemSettings,
  /** Whether `user`'s email address is confirmed; false once registered while it must be. */
  emailVerified: true,
  /** The language of each email with a code the fake API sent, oldest first. */
  verificationEmails: [] as (string | undefined)[],
  /** The language of each email about a password change the fake API sent, oldest first. */
  passwordChangedEmails: [] as (string | undefined)[],
  /** The global roles of `otherUsers`, by uuid; USER when missing. */
  globalRoles: {} as Record<string, Role>,
  /** The shopping categories, in their order. */
  categories: [] as ShoppingCategory[],
  /** The products: SYSTEM ones, and CUSTOM ones with their owner's uuid. */
  products: [] as MockProduct[],
};

/** A product in the fake API; a CUSTOM one's `ownerUuid` is whose it is. */
export type MockProduct = Product & { ownerUuid?: string };

let memoCount = 0;

/** The author fields of a memo written by `user`. */
export const authoredBy = (
  user: UserSummary,
): Pick<Memo, 'authorUuid' | 'authorUsername' | 'authorDisplayName'> => ({
  authorUuid: user.uuid,
  authorUsername: user.username,
  authorDisplayName: user.displayName ?? null,
});

/** The fields naming `user` as a memo's last editor. */
export const updatedBy = (
  user: UserSummary,
): Pick<Memo, 'updatedByUuid' | 'updatedByUsername' | 'updatedByDisplayName'> => ({
  updatedByUuid: user.uuid,
  updatedByUsername: user.username,
  updatedByDisplayName: user.displayName ?? null,
});

/**
 * Adds a memo to the signed-in user's list. It is theirs unless the author fields
 * say otherwise, e.g. `seedMemo({ ...authoredBy(otherUsers[0]), role: 'USER' })`.
 */
export const seedMemo = (
  overrides: Partial<
    Pick<
      Memo,
      | 'title'
      | 'content'
      | 'tags'
      | 'createdAt'
      | 'version'
      | 'authorUuid'
      | 'authorUsername'
      | 'authorDisplayName'
      | 'updatedByUuid'
      | 'updatedByUsername'
      | 'updatedByDisplayName'
    >
  > & { role?: Role } = {},
): MockMemo => {
  const n = ++memoCount;
  const { role = 'ADMIN', ...memo } = overrides;
  const createdAt = memo.createdAt ?? new Date(Date.UTC(2026, 0, n)).toISOString();
  const entry: MockMemo = {
    memo: {
      uuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      title: `Memo ${n}`,
      content: `Content of memo ${n}`,
      ...authoredBy(mockApi.user),
      createdAt,
      updatedAt: createdAt,
      updatedByUuid: null,
      updatedByUsername: null,
      updatedByDisplayName: null,
      version: 1,
      tags: [],
      ...memo,
    },
    role,
    assignees: [],
  };
  mockApi.memos.push(entry);
  return entry;
};

let listCount = 0;

/**
 * Adds a shopping list to the signed-in user's lists, like `seedMemo`: theirs unless the author
 * fields say otherwise. Its counts are what they say until an item is added (`seedItem`).
 */
export const seedList = (
  overrides: Partial<Omit<ShoppingList, 'uuid' | 'updatedAt'>> & { role?: Role } = {},
): MockList => {
  const n = ++listCount;
  const { role = 'ADMIN', ...list } = overrides;
  const createdAt = list.createdAt ?? new Date(Date.UTC(2026, 1, n)).toISOString();
  const entry: MockList = {
    list: {
      uuid: `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`,
      title: `List ${n}`,
      description: '',
      ...authoredBy(mockApi.user),
      createdAt,
      updatedAt: createdAt,
      updatedByUuid: null,
      updatedByUsername: null,
      updatedByDisplayName: null,
      version: 1,
      tags: [],
      itemCount: 0,
      checkedCount: 0,
      completed: false,
      totalMinor: null,
      // A new list's currency is its author's default, as the API sets it.
      currency: mockApi.user.currency,
      ...list,
    },
    role,
    assignees: [],
    items: [],
  };
  mockApi.lists.push(entry);
  return entry;
};

/** Sets a list's counts and total from its items, as the API counts them. */
const recount = ({ list, items }: MockList) => {
  list.itemCount = items.length;
  list.checkedCount = items.filter((item) => item.checked).length;
  list.completed = list.itemCount > 0 && list.checkedCount === list.itemCount;
  // Each priced item rounded half up, like MySQL's ROUND on the API's exact DECIMAL product.
  const costs = items.flatMap(({ quantity, unitPriceMinor }) =>
    unitPriceMinor === null
      ? []
      : [Math.round((Math.round(quantity * 100) * unitPriceMinor) / 100)],
  );
  list.totalMinor = costs.length > 0 ? costs.reduce((sum, cost) => sum + cost, 0) : null;
};

let itemCount = 0;

/** Adds an item to the list, unchecked and without details unless the overrides say so. */
export const seedItem = (entry: MockList, overrides: Partial<ShoppingListItem> = {}) => {
  const n = ++itemCount;
  const item: ShoppingListItem = {
    uuid: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`,
    name: `Item ${n}`,
    description: null,
    variant: null,
    quantity: 1,
    unit: 'PIECE',
    unitPriceMinor: null,
    categoryUuid: null,
    productUuid: null,
    source: null,
    checked: false,
    checkedAt: null,
    checkedByUuid: null,
    checkedByUsername: null,
    checkedByDisplayName: null,
    createdAt: new Date(Date.UTC(2026, 2, 1, 0, n)).toISOString(),
    ...overrides,
  };
  entry.items.push(item);
  recount(entry);
  return item;
};

/** Tags the way the API stores them: lowercased, unique, sorted. */
const storedTags = (tags: string[] = []) =>
  [...new Set(tags.map((tag) => tag.trim().toLowerCase()))].sort();

/**
 * Text as the API's utf8mb4_unicode_ci compares it: without case or accents. Like there, letters
 * that don't decompose, such as ł, stay themselves.
 */
const foldText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * A few of the words the API's common-password check knows. Like there, a password is too common
 * when its letters alone, ignoring case, spell one: `Password123!` is.
 */
const COMMON_PASSWORD_WORDS = ['password', 'qwerty', 'welcome'];

const isCommonPassword = (password: string) =>
  COMMON_PASSWORD_WORDS.includes(password.toLowerCase().replace(/\P{L}/gu, ''));

const tooCommon = () =>
  errorResponse(
    422,
    'PASSWORD_TOO_COMMON',
    'This password is too common, please choose another one',
  );

export const resetMockApi = () => {
  mockApi.session = false;
  mockApi.user = { ...testUser };
  mockApi.password = TEST_PASSWORD;
  mockApi.validTokens.clear();
  mockApi.memos = [];
  mockApi.lists = [];
  mockApi.accountDeleted = false;
  mockApi.signedOutOtherDevices = undefined;
  mockApi.settings = { ...DEFAULT_SETTINGS };
  mockApi.emailVerified = true;
  mockApi.verificationEmails = [];
  mockApi.passwordChangedEmails = [];
  mockApi.globalRoles = {};
  mockApi.categories = [];
  mockApi.products = [];
  memoCount = 0;
  listCount = 0;
  itemCount = 0;
};

/** Adds a shopping category at the end, as a MOD would, and returns it. */
export const seedCategory = (name: string, icon: CategoryIcon | null = null): ShoppingCategory => {
  const category = { uuid: crypto.randomUUID(), name, icon };
  mockApi.categories.push(category);
  return category;
};

/** Adds a product: SYSTEM by default, or the signed-in user's own with `source: 'CUSTOM'`. */
export const seedProduct = (name: string, overrides: Partial<MockProduct> = {}): MockProduct => {
  const product: MockProduct = {
    uuid: crypto.randomUUID(),
    name,
    categoryUuid: null,
    unit: 'PIECE',
    variants: [],
    defaultVariant: null,
    source: 'SYSTEM',
    ...overrides,
  };
  if (product.source === 'CUSTOM') product.ownerUuid ??= mockApi.user.uuid;
  mockApi.products.push(product);
  return product;
};

/** Like the API: global MODs and ADMINs manage the categories and SYSTEM products. */
const isCatalogMod = () => mockApi.user.role === 'MOD' || mockApi.user.role === 'ADMIN';

const CATALOG_MOD_ONLY =
  'Only MODs and admins can change the shopping categories and system products';

/** A name as the API stores it: trimmed and in NFC. */
const catalogName = (name: string) => name.normalize('NFC').trim();

/** Like the API's utf8mb4_unicode_ci unique indexes: names clash ignoring case and accents. */
const sameName = (a: string, b: string) => foldText(a) === foldText(b);

/** The products the signed-in user sees: the SYSTEM ones and their own. */
const visibleProducts = () =>
  mockApi.products.filter(
    ({ source, ownerUuid }) => source === 'SYSTEM' || ownerUuid === mockApi.user.uuid,
  );

/** A product without the fake's owner, as the API sends it. */
const publicProduct = ({
  uuid,
  name,
  categoryUuid,
  unit,
  variants,
  defaultVariant,
  source,
}: MockProduct): Product => ({ uuid, name, categoryUuid, unit, variants, defaultVariant, source });

/** Variants as the API stores them: trimmed, in NFC, without empty ones or duplicates (ignoring case). */
const storedVariants = (variants: string[]) =>
  variants
    .map((variant) => variant.normalize('NFC').trim())
    .filter(
      (variant, index, all) =>
        variant &&
        all.findIndex((other) => other.toLowerCase() === variant.toLowerCase()) === index,
    );

/** The variant `wanted` names, ignoring case, spelled as among `variants`; null if none is. */
const variantNamed = (variants: string[], wanted: string | null | undefined) =>
  variants.find((variant) => variant.toLowerCase() === wanted?.trim().toLowerCase()) ?? null;

/** Like the API: a default must be one of the product's variants. */
const defaultNotAVariant = () =>
  errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
    'body.defaultVariant': {
      message: 'Please provide a default variant that is one of the variants',
    },
  });

/** Every user of the fake API with their global role: the signed-in one, then the others. */
const usersWithRoles = (): UserWithRole[] => [
  {
    uuid: mockApi.user.uuid,
    username: mockApi.user.username,
    displayName: mockApi.user.displayName,
    role: mockApi.user.role,
  },
  ...otherUsers.map((user) => ({ ...user, role: mockApi.globalRoles[user.uuid] ?? 'USER' })),
];

const ROLES_ADMIN_ONLY = 'Only admins can manage global roles';

/** Whether the username and password are `user`'s. */
const checkCredentials = ({ username, password }: LoginRequest) =>
  username === mockApi.user.username && password === mockApi.password;

const issueTokens = () => {
  mockApi.session = true;
  const auth = authResponse();
  mockApi.validTokens.add(auth.accessToken);
  return HttpResponse.json(auth);
};

const isAuthorized = (request: Request) => {
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  return !!token && mockApi.validTokens.has(token);
};

const unauthorized = (code: ErrorCode = 'TOKEN_INVALID', message = 'Invalid token') =>
  errorResponse(401, code, message);

const forbidden = (code: ErrorCode, message: string) => errorResponse(403, code, message);

const NO_ACCESS = 'Memo not found or you do not have access to it';
const MEMO_CHANGED = 'This memo was changed since you started editing it';

const findMemo = (uuid: unknown) => mockApi.memos.find((entry) => entry.memo.uuid === uuid);

/** Like the API: a memo's author, MODs and ADMINs may edit it and replace its tags. */
const canEdit = ({ memo, role }: MockMemo) =>
  memo.authorUuid === mockApi.user.uuid || role === 'MOD' || role === 'ADMIN';

const listEntry = ({ memo, role }: MockMemo): MemoOnUser => ({
  memoUuid: memo.uuid,
  userUuid: mockApi.user.uuid,
  assignedByUuid: mockApi.user.uuid,
  assignedAt: memo.createdAt,
  role,
  memo,
});

/** Everyone the fake API knows: the signed-in user and the others. */
const knownUser = (uuid: string): UserSummary => {
  const found = [mockApi.user, ...otherUsers].find((u) => u.uuid === uuid);
  return found ?? { uuid, username: 'unknown', displayName: null };
};

/**
 * Everyone a memo or list is assigned to, like `GET /memos/{memoUuid}/assignments`: its author,
 * the signed-in user (assigned by the author) and the other assignees.
 */
const assignmentsOf = (
  item: Pick<Memo, 'authorUuid' | 'createdAt'>,
  role: Role,
  assignees: MockAssignee[],
): MemoAssignment[] => {
  const me = mockApi.user.uuid;
  const rows: MockAssignee[] = [];
  if (item.authorUuid !== me && !assignees.some((a) => a.userUuid === item.authorUuid)) {
    rows.push({ userUuid: item.authorUuid, role: 'ADMIN', assignedByUuid: item.authorUuid });
  }
  rows.push({ userUuid: me, role, assignedByUuid: item.authorUuid });
  rows.push(...assignees);
  return rows.map(({ userUuid, role, assignedByUuid = me }) => {
    const user = knownUser(userUuid);
    const by = knownUser(assignedByUuid);
    return {
      userUuid,
      username: user.username,
      displayName: user.displayName ?? null,
      role,
      assignedAt: item.createdAt,
      assignedByUuid,
      assignedByUsername: by.username,
      assignedByDisplayName: by.displayName ?? null,
    };
  });
};

const ROLE_ORDER: Role[] = ['USER', 'MOD', 'ADMIN'];

/** Like the API: who may remove an assignment other than the author's. */
const mayRemove = (myRole: Role, target: MemoAssignment) => {
  const me = mockApi.user.uuid;
  if (target.userUuid === me) return true;
  if (
    target.assignedByUuid === me &&
    ROLE_ORDER.indexOf(myRole) >= ROLE_ORDER.indexOf(target.role)
  ) {
    return true;
  }
  return myRole === 'ADMIN' || (myRole === 'MOD' && target.role === 'USER');
};

const LIST_NO_ACCESS = 'Shopping list not found or you do not have access to it';

const findList = (uuid: unknown) => mockApi.lists.find((entry) => entry.list.uuid === uuid);

/** Like the API: a list's author, MODs and ADMINs edit it and its items. */
const canEditList = ({ list, role }: MockList) =>
  list.authorUuid === mockApi.user.uuid || role !== 'USER';

const LIST_EDIT_FORBIDDEN = "Only the shopping list's author, ADMINs and MODs can edit it";
const ITEM_NOT_FOUND = 'The shopping list has no such item';
const CURRENCY_INVALID = 'Please provide a currency as a three-letter ISO 4217 code, such as PLN';

const listOnUser = ({ list, role }: MockList): ShoppingListEntry => ({
  listUuid: list.uuid,
  userUuid: mockApi.user.uuid,
  assignedByUuid: mockApi.user.uuid,
  assignedAt: list.createdAt,
  role,
  list,
});

/** What a page is ordered and filtered by; `q` also searches `searched` besides the title. */
type Pageable = {
  uuid: string;
  title: string;
  createdAt: string;
  tags: string[];
  searched?: string[];
};

/**
 * A page like the API's `GET /memos` and `GET /shopping-lists`: newest first (ties by uuid),
 * `limit` (20 by default) entries after `cursor`, filtered by `q` in the title and by `tags`
 * with `match`. The cursor is this fake's own; the app passes it back without reading it.
 */
const pageOf = <T, E>(
  request: Request,
  entries: T[],
  itemOf: (entry: T) => Pageable,
  toItem: (entry: T) => E,
) => {
  const query = new URL(request.url).searchParams;
  const limit = Number(query.get('limit') ?? 20);
  const cursor = query.get('cursor');
  const q = foldText(query.get('q') ?? '');
  const tags = storedTags(query.getAll('tags'));
  const matches = (entry: T) => {
    const item = itemOf(entry);
    const hasTag = (tag: string) => item.tags.includes(tag);
    return (
      [item.title, ...(item.searched ?? [])].some((text) => foldText(text).includes(q)) &&
      (tags.length === 0 || (query.get('match') === 'any' ? tags.some(hasTag) : tags.every(hasTag)))
    );
  };
  const position = (entry: T) => `${itemOf(entry).createdAt}|${itemOf(entry).uuid}`;
  const newestFirst = entries.filter(matches).sort((a, b) => (position(a) < position(b) ? 1 : -1));
  const rest = cursor ? newestFirst.filter((entry) => position(entry) < cursor) : newestFirst;
  const page = rest.slice(0, limit);
  return HttpResponse.json({
    items: page.map(toItem),
    nextCursor: rest.length > limit ? position(page[page.length - 1]) : null,
  });
};

/** How many of the given tag lists carry each tag, by name. */
const tagCounts = (tagLists: string[][]) => {
  const counts = new Map<string, number>();
  for (const tags of tagLists) {
    for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
};

/** Handlers for every endpoint the app calls, behaving like the real API. */
export const handlers = [
  http.post(api('/auth/register'), async ({ request }) => {
    const body = (await request.json()) as RegisterRequest;
    if (isCommonPassword(body.password)) return tooCommon();
    if (!mockApi.settings.registrationEnabled)
      return forbidden('REGISTRATION_CLOSED', 'Registration is turned off');
    mockApi.user = {
      ...testUser,
      username: body.username,
      // Like the API: stored lowercased in Unicode NFC.
      email: body.email.normalize('NFC').toLowerCase(),
      displayName: body.displayName ?? null,
    };
    mockApi.password = body.password;
    // Like the API: the account waits for its code while an admin requires one.
    mockApi.emailVerified = !mockApi.settings.emailVerificationRequired;
    if (!mockApi.emailVerified) mockApi.verificationEmails.push(body.language);
    return HttpResponse.json(mockApi.user, { status: 201 });
  }),

  http.post(api('/auth/login'), async ({ request }) => {
    const credentials = (await request.json()) as LoginRequest;
    if (!checkCredentials(credentials)) {
      return unauthorized('INVALID_CREDENTIALS', 'Invalid credentials');
    }
    // Like the API: only once the password is right.
    if (!mockApi.emailVerified) {
      return forbidden(
        'EMAIL_NOT_VERIFIED',
        'Please confirm your email address with the code sent to it',
      );
    }
    return issueTokens();
  }),

  http.post(api('/auth/verify-email'), async ({ request }) => {
    const { code, ...credentials } = (await request.json()) as VerifyEmailRequest;
    if (!checkCredentials(credentials)) {
      return unauthorized('INVALID_CREDENTIALS', 'Invalid credentials');
    }
    if (!mockApi.emailVerified && code !== VERIFICATION_CODE) {
      return forbidden('VERIFICATION_CODE_INVALID', 'The code is incorrect');
    }
    mockApi.emailVerified = true;
    return issueTokens();
  }),

  http.post(api('/auth/verify-email/resend'), async ({ request }) => {
    const { language, ...credentials } = (await request.json()) as ResendVerificationRequest;
    if (!checkCredentials(credentials)) {
      return unauthorized('INVALID_CREDENTIALS', 'Invalid credentials');
    }
    if (!mockApi.emailVerified) mockApi.verificationEmails.push(language);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(api('/auth/refresh'), () =>
    mockApi.session
      ? issueTokens()
      : unauthorized('REFRESH_TOKEN_MISSING', 'No refresh token in cookie'),
  ),

  http.post(api('/auth/logout'), () => {
    if (!mockApi.session)
      return unauthorized('REFRESH_TOKEN_MISSING', 'No refresh token in cookie');
    mockApi.session = false;
    mockApi.validTokens.clear();
    return new HttpResponse(null, { status: 204 });
  }),

  // Like the API: anyone may read the settings, without a token.
  http.get(api('/settings'), () => HttpResponse.json(mockApi.settings)),

  http.patch(api('/settings'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (mockApi.user.role !== 'ADMIN') {
      return forbidden('SETTINGS_ADMIN_ONLY', 'Only admins can change the system settings');
    }
    const changes = (await request.json()) as SystemSettingsUpdateRequest;
    mockApi.settings = { ...mockApi.settings, ...changes };
    // Like the API: turning confirmation off confirms the accounts waiting for their code.
    if (changes.emailVerificationRequired === false) mockApi.emailVerified = true;
    return HttpResponse.json(mockApi.settings);
  }),

  // Like the API: anyone signed in lists the categories; global MODs and ADMINs change them.
  http.get(api('/shopping-categories'), ({ request }) =>
    isAuthorized(request) ? HttpResponse.json(mockApi.categories) : unauthorized(),
  ),

  http.post(api('/shopping-categories'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (!isCatalogMod()) return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    const body = (await request.json()) as ShoppingCategoryRequest;
    const name = catalogName(body.name);
    if (mockApi.categories.some((category) => sameName(category.name, name))) {
      return errorResponse(409, 'CATEGORY_NAME_TAKEN', 'A category with this name already exists');
    }
    return HttpResponse.json(seedCategory(name, body.icon ?? null), { status: 201 });
  }),

  // Like the API: every category once, or 409 and nothing changes.
  http.put(api('/shopping-categories/order'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (!isCatalogMod()) return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    const { uuids } = (await request.json()) as { uuids: string[] };
    const ordered = uuids.map((uuid) => mockApi.categories.find((c) => c.uuid === uuid));
    if (uuids.length !== mockApi.categories.length || ordered.includes(undefined)) {
      return errorResponse(
        409,
        'CATEGORY_ORDER_CHANGED',
        'The categories were changed meanwhile; load them again to order them',
      );
    }
    mockApi.categories = ordered as ShoppingCategory[];
    return HttpResponse.json(mockApi.categories);
  }),

  // Like the API: fields left out stay as they are.
  http.patch(api('/shopping-categories/:uuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (!isCatalogMod()) return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    const category = mockApi.categories.find(({ uuid }) => uuid === params.uuid);
    if (!category) return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    const body = (await request.json()) as ShoppingCategoryUpdateRequest;
    const name = body.name === undefined ? category.name : catalogName(body.name);
    if (mockApi.categories.some((c) => c !== category && sameName(c.name, name))) {
      return errorResponse(409, 'CATEGORY_NAME_TAKEN', 'A category with this name already exists');
    }
    category.name = name;
    if (body.icon !== undefined) category.icon = body.icon;
    return HttpResponse.json(category);
  }),

  // Like the API: a deleted category's products stay, without one.
  http.delete(api('/shopping-categories/:uuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (!isCatalogMod()) return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    if (!mockApi.categories.some(({ uuid }) => uuid === params.uuid)) {
      return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    mockApi.categories = mockApi.categories.filter(({ uuid }) => uuid !== params.uuid);
    for (const product of mockApi.products) {
      if (product.categoryUuid === params.uuid) product.categoryUuid = null;
    }
    return new HttpResponse(null, { status: 204 });
  }),

  // Like the API: the SYSTEM products and the user's own, by name with SYSTEM first, filtered
  // by `source` and `search` (ignoring case and accents), `limit` (20 by default) after `offset`.
  http.get(api('/products'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const query = new URL(request.url).searchParams;
    const source = query.get('source') ?? 'all';
    const search = foldText(query.get('search') ?? '');
    const offset = Number(query.get('offset') ?? 0);
    return HttpResponse.json(
      visibleProducts()
        .filter(
          (product) =>
            (source === 'all' || (source === 'system') === (product.source === 'SYSTEM')) &&
            foldText(product.name).includes(search),
        )
        .sort(
          (a, b) =>
            foldText(a.name).localeCompare(foldText(b.name)) || b.source.localeCompare(a.source),
        )
        .slice(offset, offset + Number(query.get('limit') ?? 20))
        .map(publicProduct),
    );
  }),

  http.post(api('/products'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const body = (await request.json()) as ProductCreateRequest;
    if (body.source === 'SYSTEM' && !isCatalogMod()) {
      return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    }
    const name = catalogName(body.name);
    const categoryUuid = body.categoryUuid ?? null;
    if (categoryUuid && !mockApi.categories.some(({ uuid }) => uuid === categoryUuid)) {
      return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    const variants = storedVariants(body.variants ?? []);
    const defaultVariant = variantNamed(variants, body.defaultVariant);
    if (body.defaultVariant && !defaultVariant) return defaultNotAVariant();
    // Unique among the SYSTEM products, or among the user's own.
    if (visibleProducts().some((p) => p.source === body.source && sameName(p.name, name))) {
      return errorResponse(409, 'PRODUCT_NAME_TAKEN', 'A product with this name already exists');
    }
    const product = seedProduct(name, {
      categoryUuid,
      unit: body.unit ?? 'PIECE',
      variants,
      defaultVariant,
      source: body.source,
    });
    return HttpResponse.json(publicProduct(product), { status: 201 });
  }),

  // Like the API: a SYSTEM product for MODs and ADMINs, a CUSTOM one for its owner only.
  http.patch(api('/products/:uuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const product = visibleProducts().find(({ uuid }) => uuid === params.uuid);
    if (!product) return errorResponse(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (product.source === 'SYSTEM' && !isCatalogMod()) {
      return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    }
    const changes = (await request.json()) as ProductUpdateRequest;
    const { categoryUuid } = changes;
    if (categoryUuid && !mockApi.categories.some(({ uuid }) => uuid === categoryUuid)) {
      return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    // Like the API: new variants replace the old, and the default must be one of them; a default
    // left out stays while its variant does.
    const variants =
      changes.variants === undefined ? product.variants : storedVariants(changes.variants);
    const defaultVariant = variantNamed(
      variants,
      changes.defaultVariant === undefined ? product.defaultVariant : changes.defaultVariant,
    );
    if (changes.defaultVariant && !defaultVariant) return defaultNotAVariant();
    const name = changes.name === undefined ? product.name : catalogName(changes.name);
    const taken = visibleProducts().some(
      (p) => p !== product && p.source === product.source && sameName(p.name, name),
    );
    if (taken) {
      return errorResponse(409, 'PRODUCT_NAME_TAKEN', 'A product with this name already exists');
    }
    product.name = name;
    if (categoryUuid !== undefined) product.categoryUuid = categoryUuid;
    product.unit = changes.unit ?? product.unit;
    Object.assign(product, { variants, defaultVariant });
    return HttpResponse.json(publicProduct(product));
  }),

  http.delete(api('/products/:uuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const product = visibleProducts().find(({ uuid }) => uuid === params.uuid);
    if (!product) return errorResponse(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (product.source === 'SYSTEM' && !isCatalogMod()) {
      return forbidden('CATALOG_MOD_ONLY', CATALOG_MOD_ONLY);
    }
    mockApi.products = mockApi.products.filter((p) => p !== product);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api('/users/me'), ({ request }) =>
    isAuthorized(request) ? HttpResponse.json(mockApi.user) : unauthorized(),
  ),

  // Like the API, except that an item's change doesn't move its list up: the fake keeps no date of it.
  http.get(api('/users/me/overview'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const latest = <T extends { updatedAt: string }>(all: T[]) =>
      [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
    return HttpResponse.json({
      memoCount: mockApi.memos.length,
      shoppingListCount: mockApi.lists.length,
      recentMemos: latest(mockApi.memos.map(({ memo }) => memo)).map(
        ({ uuid, title, updatedAt }) => ({ uuid, title, updatedAt }),
      ),
      recentShoppingLists: latest(mockApi.lists.map(({ list }) => list)).map(
        ({ uuid, title, itemCount, checkedCount, completed }) => ({
          uuid,
          title,
          itemCount,
          checkedCount,
          completed,
        }),
      ),
    } satisfies Overview);
  }),

  // Like the API: the display name trimmed (empty removes it), and only a currency Intl knows.
  http.patch(api('/users/me'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { displayName, currency } = (await request.json()) as UserUpdateRequest;
    if (currency !== undefined && !Intl.supportedValuesOf('currency').includes(currency)) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
        'body.currency': { message: CURRENCY_INVALID },
      });
    }
    mockApi.user = {
      ...mockApi.user,
      ...(displayName !== undefined && { displayName: displayName?.trim() || null }),
      ...(currency !== undefined && { currency }),
    };
    return HttpResponse.json(mockApi.user);
  }),

  // Like the API: admins only. Without `search` the MODs and ADMINs, with it anyone whose
  // username or display name contains it, ignoring case and accents; by username, `limit` of them.
  http.get(api('/users/roles'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (mockApi.user.role !== 'ADMIN') return forbidden('ROLES_ADMIN_ONLY', ROLES_ADMIN_ONLY);
    const query = new URL(request.url).searchParams;
    const search = foldText(query.get('search') ?? '');
    const matches = ({ username, displayName, role }: UserWithRole) =>
      search
        ? foldText(username).includes(search) || foldText(displayName ?? '').includes(search)
        : role !== 'USER';
    return HttpResponse.json(
      usersWithRoles()
        .filter(matches)
        .sort((a, b) => foldText(a.username).localeCompare(foldText(b.username)))
        .slice(0, Number(query.get('limit') ?? 20)),
    );
  }),

  // Like the API: admins only, and the only admin keeps the role.
  http.put(api('/users/:userUuid/role'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    if (mockApi.user.role !== 'ADMIN') return forbidden('ROLES_ADMIN_ONLY', ROLES_ADMIN_ONLY);
    const { role } = (await request.json()) as UserRoleUpdateRequest;
    const users = usersWithRoles();
    const target = users.find(({ uuid }) => uuid === String(params.userUuid).toLowerCase());
    if (!target) return errorResponse(404, 'USER_NOT_FOUND', 'User not found');
    const admins = users.filter((user) => user.role === 'ADMIN');
    if (role !== 'ADMIN' && admins.length === 1 && admins[0].uuid === target.uuid) {
      return errorResponse(
        409,
        'LAST_ADMIN',
        "The only admin can't be given another role; make someone else an admin first",
      );
    }
    if (target.uuid === mockApi.user.uuid) mockApi.user = { ...mockApi.user, role };
    else mockApi.globalRoles[target.uuid] = role;
    return HttpResponse.json({ ...target, role });
  }),

  // Like the API: checks the new password, then the current one, signs out the other devices
  // unless told not to (this one stays signed in), and then emails the account in `language`.
  http.put(api('/auth/password'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const body = (await request.json()) as ChangePasswordRequest;
    if (isCommonPassword(body.newPassword)) return tooCommon();
    if (body.currentPassword !== mockApi.password) {
      return forbidden('INCORRECT_PASSWORD', 'Incorrect password');
    }
    mockApi.password = body.newPassword;
    mockApi.signedOutOtherDevices = body.signOutOtherDevices ?? true;
    mockApi.passwordChangedEmails.push(body.language);
    return new HttpResponse(null, { status: 204 });
  }),

  // Like the API: checks the password, then deletes the account and all its sessions.
  http.delete(api('/users/me'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { password } = (await request.json()) as DeleteAccountRequest;
    if (password !== mockApi.password) return forbidden('INCORRECT_PASSWORD', 'Incorrect password');
    mockApi.accountDeleted = true;
    mockApi.session = false;
    mockApi.validTokens.clear();
    mockApi.memos = [];
    mockApi.lists = [];
    return new HttpResponse(null, {
      status: 204,
      headers: { 'Set-Cookie': 'refreshToken=; Path=/auth; Max-Age=0' },
    });
  }),

  http.get(api('/memos'), ({ request }) =>
    isAuthorized(request)
      ? pageOf(request, mockApi.memos, ({ memo }) => memo, listEntry)
      : unauthorized(),
  ),

  http.post(api('/memos/create'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const body = (await request.json()) as MemoCreateRequest;
    const { memo } = seedMemo({ title: body.title, content: body.content, role: 'ADMIN' });
    memo.tags = storedTags(body.tags);
    memo.createdAt = memo.updatedAt = new Date().toISOString();
    return HttpResponse.json(memo, { status: 201 });
  }),

  http.get(api('/memos/:memoUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findMemo(params.memoUuid);
    return entry ? HttpResponse.json(listEntry(entry)) : forbidden('MEMO_NO_ACCESS', NO_ACCESS);
  }),

  http.patch(api('/memos/:memoUuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findMemo(params.memoUuid);
    if (!entry) return forbidden('MEMO_NO_ACCESS', NO_ACCESS);
    if (!canEdit(entry))
      return forbidden(
        'MEMO_EDIT_FORBIDDEN',
        "Only the memo's author, ADMINs and MODs can edit it",
      );
    const { title, content, tags, expectedVersion } = (await request.json()) as MemoUpdateRequest;
    // Like the API: an edit of another version is refused, and an empty one saves nothing.
    if (expectedVersion !== undefined && expectedVersion !== entry.memo.version) {
      return errorResponse(409, 'MEMO_CHANGED', MEMO_CHANGED);
    }
    if (title === undefined && content === undefined && tags === undefined) {
      return HttpResponse.json(entry.memo);
    }
    entry.memo = {
      ...entry.memo,
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(tags !== undefined && { tags: storedTags(tags) }),
      version: entry.memo.version + 1,
      updatedAt: new Date().toISOString(),
      ...updatedBy(mockApi.user),
    };
    return HttpResponse.json(entry.memo);
  }),

  http.delete(api('/memos/:memoUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findMemo(params.memoUuid);
    if (!entry) return forbidden('MEMO_NO_ACCESS', NO_ACCESS);
    if (entry.memo.authorUuid !== mockApi.user.uuid && entry.role !== 'ADMIN') {
      return forbidden('MEMO_DELETE_FORBIDDEN', "Only the memo's author and ADMINs can delete it");
    }
    mockApi.memos = mockApi.memos.filter((other) => other !== entry);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(api('/memos/assign'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const { memoUuid, userUuid, role = 'USER' } = (await request.json()) as MemoOnUserCreateRequest;
    const entry = findMemo(memoUuid);
    if (!entry) return forbidden('MEMO_NO_ACCESS', NO_ACCESS);
    if (entry.role === 'USER') {
      return forbidden(
        'MEMO_ASSIGN_FORBIDDEN',
        'Only users with sufficient permissions can assign memos to other users',
      );
    }
    if (entry.role === 'MOD' && role !== 'USER') {
      return forbidden('ROLE_NOT_ASSIGNABLE', `Only the memo's ADMINs can assign the ${role} role`);
    }
    if (!otherUsers.some((u) => u.uuid === userUuid)) {
      return errorResponse(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (entry.assignees.some((a) => a.userUuid === userUuid)) {
      return errorResponse(409, 'ALREADY_ASSIGNED', 'The user is already assigned to the memo');
    }
    entry.assignees.push({ userUuid, role });
    const assigned: MemoOnUser = {
      memoUuid,
      userUuid,
      assignedByUuid: mockApi.user.uuid,
      assignedAt: new Date().toISOString(),
      role,
    };
    return HttpResponse.json(assigned, { status: 201 });
  }),

  http.get(api('/memos/:memoUuid/assignments'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findMemo(params.memoUuid);
    return entry
      ? HttpResponse.json(assignmentsOf(entry.memo, entry.role, entry.assignees))
      : forbidden('MEMO_NO_ACCESS', NO_ACCESS);
  }),

  http.delete(api('/memos/:memoUuid/assignments/:userUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findMemo(params.memoUuid);
    if (!entry) return forbidden('MEMO_NO_ACCESS', NO_ACCESS);
    const target = assignmentsOf(entry.memo, entry.role, entry.assignees).find(
      (a) => a.userUuid === params.userUuid,
    );
    if (!target) {
      return errorResponse(404, 'NOT_ASSIGNED', 'The user is not assigned to the memo');
    }
    if (target.userUuid === entry.memo.authorUuid) {
      return forbidden('AUTHOR_NOT_REMOVABLE', "The memo's author can't be removed from it");
    }
    if (!mayRemove(entry.role, target)) {
      return forbidden(
        'ASSIGNMENT_REMOVE_FORBIDDEN',
        "Only the memo's ADMINs, its MODs (for USERs) and whoever assigned the user, with a role at least as high, can remove this assignment",
      );
    }
    if (target.userUuid === mockApi.user.uuid) {
      mockApi.memos = mockApi.memos.filter((other) => other !== entry);
    } else {
      entry.assignees = entry.assignees.filter((a) => a.userUuid !== target.userUuid);
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api('/tags'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const counts = tagCounts(mockApi.memos.map(({ memo }) => memo.tags));
    return HttpResponse.json(counts.map(([name, memoCount]) => ({ name, memoCount })));
  }),

  http.get(api('/tags/shopping-lists'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const counts = tagCounts(mockApi.lists.map(({ list }) => list.tags));
    return HttpResponse.json(counts.map(([name, listCount]) => ({ name, listCount })));
  }),

  // Like the API: `q` searches the titles and the items' names.
  http.get(api('/shopping-lists'), ({ request }) =>
    isAuthorized(request)
      ? pageOf(
          request,
          mockApi.lists,
          ({ list, items }) => ({ ...list, searched: items.map(({ name }) => name) }),
          listOnUser,
        )
      : unauthorized(),
  ),

  http.post(api('/shopping-lists/create'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const body = (await request.json()) as ShoppingListCreateRequest;
    const { list } = seedList({
      title: body.title,
      description: body.description ?? '',
      tags: storedTags(body.tags),
      createdAt: new Date().toISOString(),
    });
    return HttpResponse.json(list, { status: 201 });
  }),

  http.get(api('/shopping-lists/:listUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    return entry
      ? HttpResponse.json(listOnUser(entry))
      : forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
  }),

  http.patch(api('/shopping-lists/:listUuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (!canEditList(entry)) return forbidden('SHOPPING_LIST_EDIT_FORBIDDEN', LIST_EDIT_FORBIDDEN);
    const { title, description, tags, expectedVersion } =
      (await request.json()) as ShoppingListUpdateRequest;
    if (expectedVersion !== undefined && expectedVersion !== entry.list.version) {
      return errorResponse(
        409,
        'SHOPPING_LIST_CHANGED',
        'This shopping list was changed since you started editing it',
      );
    }
    if (title === undefined && description === undefined && tags === undefined) {
      return HttpResponse.json(entry.list);
    }
    entry.list = {
      ...entry.list,
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(tags !== undefined && { tags: storedTags(tags) }),
      version: entry.list.version + 1,
      updatedAt: new Date().toISOString(),
      ...updatedBy(mockApi.user),
    };
    return HttpResponse.json(entry.list);
  }),

  // Like the API: editors only, while no item has a price (or to the currency it has), and
  // without raising the version.
  http.put(api('/shopping-lists/:listUuid/currency'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (!canEditList(entry)) return forbidden('SHOPPING_LIST_EDIT_FORBIDDEN', LIST_EDIT_FORBIDDEN);
    const { currency } = (await request.json()) as ShoppingListCurrencyRequest;
    if (!Intl.supportedValuesOf('currency').includes(currency)) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', {
        'body.currency': { message: CURRENCY_INVALID },
      });
    }
    const priced = entry.items.some(({ unitPriceMinor }) => unitPriceMinor !== null);
    if (priced && currency !== entry.list.currency) {
      return errorResponse(
        409,
        'SHOPPING_LIST_CURRENCY_LOCKED',
        "The currency can't change once items have prices",
      );
    }
    entry.list = {
      ...entry.list,
      currency,
      updatedAt: new Date().toISOString(),
      ...updatedBy(mockApi.user),
    };
    return HttpResponse.json(entry.list);
  }),

  http.delete(api('/shopping-lists/:listUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (entry.list.authorUuid !== mockApi.user.uuid && entry.role !== 'ADMIN') {
      return forbidden(
        'SHOPPING_LIST_DELETE_FORBIDDEN',
        "Only the shopping list's author and ADMINs can delete it",
      );
    }
    mockApi.lists = mockApi.lists.filter((other) => other !== entry);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(api('/shopping-lists/assign'), async ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const body = (await request.json()) as ShoppingListOnUserCreateRequest;
    const { listUuid, userUuid, role = 'USER' } = body;
    const entry = findList(listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (entry.role === 'USER') {
      return forbidden(
        'SHOPPING_LIST_ASSIGN_FORBIDDEN',
        'Only users with sufficient permissions can assign shopping lists to other users',
      );
    }
    if (entry.role === 'MOD' && role !== 'USER') {
      return forbidden(
        'SHOPPING_LIST_ROLE_NOT_ASSIGNABLE',
        `Only the shopping list's ADMINs can assign the ${role} role`,
      );
    }
    if (!otherUsers.some((u) => u.uuid === userUuid)) {
      return errorResponse(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (entry.assignees.some((a) => a.userUuid === userUuid)) {
      return errorResponse(
        409,
        'SHOPPING_LIST_ALREADY_ASSIGNED',
        'The user is already assigned to the shopping list',
      );
    }
    entry.assignees.push({ userUuid, role });
    const assigned: ShoppingListOnUser = {
      listUuid,
      userUuid,
      assignedByUuid: mockApi.user.uuid,
      assignedAt: new Date().toISOString(),
      role,
    };
    return HttpResponse.json(assigned, { status: 201 });
  }),

  // Like the API: anyone with access reads the items and checks them; editors change them.
  http.get(api('/shopping-lists/:listUuid/items'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    return entry
      ? HttpResponse.json(entry.items)
      : forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
  }),

  http.post(api('/shopping-lists/:listUuid/items'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (!canEditList(entry)) return forbidden('SHOPPING_LIST_EDIT_FORBIDDEN', LIST_EDIT_FORBIDDEN);
    const body = (await request.json()) as ShoppingListItemCreateRequest;
    const product = body.productUuid
      ? visibleProducts().find(({ uuid }) => uuid === body.productUuid)
      : undefined;
    if (body.productUuid && !product) {
      return errorResponse(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }
    if (body.categoryUuid && !mockApi.categories.some(({ uuid }) => uuid === body.categoryUuid)) {
      return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    if (entry.items.length >= 200) {
      return errorResponse(409, 'SHOPPING_LIST_FULL', 'A shopping list can have at most 200 items');
    }
    const item = seedItem(entry, {
      name: catalogName(body.name),
      description: body.description?.trim() || null,
      variant: body.variant?.trim() || null,
      quantity: body.quantity ?? 1,
      unit: body.unit ?? 'PIECE',
      unitPriceMinor: body.unitPriceMinor ?? null,
      categoryUuid: body.categoryUuid ?? null,
      productUuid: product?.uuid ?? null,
      source: product?.source ?? null,
      createdAt: new Date().toISOString(),
    });
    return HttpResponse.json(item, { status: 201 });
  }),

  http.patch(api('/shopping-lists/:listUuid/items/:itemUuid'), async ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (!canEditList(entry)) return forbidden('SHOPPING_LIST_EDIT_FORBIDDEN', LIST_EDIT_FORBIDDEN);
    const changes = (await request.json()) as ShoppingListItemUpdateRequest;
    const { categoryUuid } = changes;
    if (categoryUuid && !mockApi.categories.some(({ uuid }) => uuid === categoryUuid)) {
      return errorResponse(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    const item = entry.items.find(({ uuid }) => uuid === params.itemUuid);
    if (!item) return errorResponse(404, 'SHOPPING_LIST_ITEM_NOT_FOUND', ITEM_NOT_FOUND);
    // Like the API: left out stays, null (or an empty text) removes.
    const text = (value: string | null | undefined, old: string | null) =>
      value === undefined ? old : value?.trim() || null;
    Object.assign(item, {
      name: changes.name === undefined ? item.name : catalogName(changes.name),
      description: text(changes.description, item.description),
      variant: text(changes.variant, item.variant),
      quantity: changes.quantity ?? item.quantity,
      unit: changes.unit ?? item.unit,
      unitPriceMinor:
        changes.unitPriceMinor === undefined ? item.unitPriceMinor : changes.unitPriceMinor,
      categoryUuid: categoryUuid === undefined ? item.categoryUuid : categoryUuid,
    });
    recount(entry);
    return HttpResponse.json(item);
  }),

  http.delete(api('/shopping-lists/:listUuid/items/:itemUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    if (!canEditList(entry)) return forbidden('SHOPPING_LIST_EDIT_FORBIDDEN', LIST_EDIT_FORBIDDEN);
    if (!entry.items.some(({ uuid }) => uuid === params.itemUuid)) {
      return errorResponse(404, 'SHOPPING_LIST_ITEM_NOT_FOUND', ITEM_NOT_FOUND);
    }
    entry.items = entry.items.filter(({ uuid }) => uuid !== params.itemUuid);
    recount(entry);
    return new HttpResponse(null, { status: 204 });
  }),

  // Like the API: sets the state, so checking a checked item changes nothing.
  http.put(
    api('/shopping-lists/:listUuid/items/:itemUuid/checked'),
    async ({ request, params }) => {
      if (!isAuthorized(request)) return unauthorized();
      const entry = findList(params.listUuid);
      if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
      const item = entry.items.find(({ uuid }) => uuid === params.itemUuid);
      if (!item) return errorResponse(404, 'SHOPPING_LIST_ITEM_NOT_FOUND', ITEM_NOT_FOUND);
      const { checked } = (await request.json()) as { checked: boolean };
      if (checked !== item.checked) {
        Object.assign(
          item,
          checked
            ? {
                checked,
                checkedAt: new Date().toISOString(),
                checkedByUuid: mockApi.user.uuid,
                checkedByUsername: mockApi.user.username,
                checkedByDisplayName: mockApi.user.displayName ?? null,
              }
            : {
                checked,
                checkedAt: null,
                checkedByUuid: null,
                checkedByUsername: null,
                checkedByDisplayName: null,
              },
        );
        recount(entry);
      }
      return HttpResponse.json(item);
    },
  ),

  http.get(api('/shopping-lists/:listUuid/assignments'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    const assignments: ShoppingListAssignment[] = assignmentsOf(
      entry.list,
      entry.role,
      entry.assignees,
    );
    return HttpResponse.json(assignments);
  }),

  http.delete(api('/shopping-lists/:listUuid/assignments/:userUuid'), ({ request, params }) => {
    if (!isAuthorized(request)) return unauthorized();
    const entry = findList(params.listUuid);
    if (!entry) return forbidden('SHOPPING_LIST_NO_ACCESS', LIST_NO_ACCESS);
    const target = assignmentsOf(entry.list, entry.role, entry.assignees).find(
      (a) => a.userUuid === params.userUuid,
    );
    if (!target) {
      return errorResponse(
        404,
        'SHOPPING_LIST_NOT_ASSIGNED',
        'The user is not assigned to the shopping list',
      );
    }
    if (target.userUuid === entry.list.authorUuid) {
      return forbidden(
        'SHOPPING_LIST_AUTHOR_NOT_REMOVABLE',
        "The shopping list's author can't be removed from it",
      );
    }
    if (!mayRemove(entry.role, target)) {
      return forbidden(
        'SHOPPING_LIST_ASSIGNMENT_REMOVE_FORBIDDEN',
        "Only the shopping list's ADMINs, its MODs (for USERs) and whoever assigned the user, with a role at least as high, can remove this assignment",
      );
    }
    if (target.userUuid === mockApi.user.uuid) {
      mockApi.lists = mockApi.lists.filter((other) => other !== entry);
    } else {
      entry.assignees = entry.assignees.filter((a) => a.userUuid !== target.userUuid);
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api('/users'), ({ request }) => {
    if (!isAuthorized(request)) return unauthorized();
    const search = new URL(request.url).searchParams.get('search')?.toLowerCase() ?? '';
    return HttpResponse.json(
      otherUsers.filter(
        // Like the API, both ignore case.
        (u) =>
          u.username.toLowerCase().includes(search) ||
          (u.displayName ?? '').toLowerCase().includes(search),
      ),
    );
  }),
];
