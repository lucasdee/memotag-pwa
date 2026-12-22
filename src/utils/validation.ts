// Client-side checks that mirror the API's validation rules, so most mistakes are
// caught before a request. The API still validates everything; its 422 messages
// are shown the same way (see fieldErrors in api/errors.ts). In English, the messages
// are the API's word for word (the catalogs' `validation` texts).

import type { InputHTMLAttributes } from 'react';
import i18n from '../i18n/i18n';
import { currencyDigits, formatPrice, priceInput, quantityInput } from './format';

/** Field name to message, for the invalid fields only. */
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** bcrypt, which the API hashes passwords with, only uses the first 72 bytes. */
const MAX_PASSWORD_BYTES = 72;

/** The API's shortest new password. Login takes shorter ones, set before the rule. */
const MIN_PASSWORD_LENGTH = 12;

/**
 * The kinds of characters the API requires in a new password: a lowercase and an uppercase
 * letter (of any script, so `ą` and `Ł` count), a digit 0–9, and a symbol, which is anything
 * that is neither a letter nor a digit, spaces and emoji included.
 */
const PASSWORD_KINDS = [/\p{Ll}/u, /\p{Lu}/u, /[0-9]/, /[^\p{L}\p{Nd}]/u];

/** Names shorter than this don't count: an email address `ab@…` would forbid every "ab". */
const MIN_NAME_LENGTH = 3;

/**
 * The password rules in the `passwordrules` attribute's terms, for new-password fields: Safari
 * and password managers that read it then suggest passwords the API accepts.
 */
export const newPasswordInput = {
  passwordrules: `minlength: ${MIN_PASSWORD_LENGTH}; required: lower; required: upper; required: digit; required: special;`,
} as InputHTMLAttributes<HTMLInputElement>;

/** The API's email pattern. */
const EMAIL_PATTERN = /^(.+)@(.+)\.(.+)$/;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

/**
 * The API stores usernames in Unicode NFC and checks the length of that form, which can
 * differ from what was typed: 'e' plus a combining accent becomes one 'é'.
 */
export const validateUsername = (username: string): string | undefined => {
  const { length } = username.normalize('NFC');
  if (length < 3) return i18n.t('validation.usernameTooShort');
  if (length > 64) return i18n.t('validation.usernameTooLong');
};

/** What a new password may not contain: the username, and the email address before its `@`. */
export type PasswordNames = { username: string; email: string };

/**
 * A new password, as the API checks it at registration and when it is changed. The names are
 * compared ignoring case, in the form the API stores them: the username in NFC, the email in NFC
 * and lowercased. The API also refuses common passwords and ones found in data breaches, which
 * only it can tell (`isRefusedPassword`).
 */
export const validatePassword = (
  password: string,
  { username, email }: PasswordNames,
): string | undefined => {
  if (password.length < MIN_PASSWORD_LENGTH) return i18n.t('validation.passwordTooShort');
  if (password.length > 72) return i18n.t('validation.passwordTooLong');
  if (byteLength(password) > MAX_PASSWORD_BYTES) return i18n.t('validation.passwordTooManyBytes');
  if (!PASSWORD_KINDS.every((kind) => kind.test(password))) {
    return i18n.t('validation.passwordTooSimple');
  }
  const storedEmail = email.normalize('NFC').toLowerCase();
  const at = storedEmail.lastIndexOf('@');
  // Without an `@` the email is invalid anyway, and has no local part to compare.
  const names = [username.normalize('NFC').toLowerCase(), at < 0 ? '' : storedEmail.slice(0, at)];
  const lowered = password.normalize('NFC').toLowerCase();
  if (names.some((name) => name.length >= MIN_NAME_LENGTH && lowered.includes(name))) {
    return i18n.t('validation.passwordContainsName');
  }
};

/**
 * The API stores email addresses lowercased in Unicode NFC and checks the length of that
 * form, which can be longer than what was typed: 'İ' lowercases to 'i' plus a combining dot.
 */
export const validateEmail = (email: string): string | undefined => {
  if (!EMAIL_PATTERN.test(email)) return i18n.t('validation.emailInvalid');
  if (email.normalize('NFC').toLowerCase().length > 128) return i18n.t('validation.emailTooLong');
};

/**
 * The code that confirms an email address, as the API takes it: 8 digits. Spaces don't count,
 * so a code pasted as "1234 5678" works.
 */
export const verificationCode = (code: string) => code.replace(/\s/g, '');

export const validateVerificationCode = (code: string): string | undefined => {
  if (!/^\d{8}$/.test(verificationCode(code))) return i18n.t('validation.codeInvalid');
};

export const validateDisplayName = (displayName: string): string | undefined => {
  if (displayName.length > 64) return i18n.t('validation.displayNameTooLong');
};

/**
 * A shopping category's or product's name. The API stores it trimmed and in Unicode NFC, and
 * checks the length of that form: trimming can empty it, and NFC lengthens a few characters.
 */
export const validateCatalogName = (name: string): string | undefined => {
  const { length } = name.normalize('NFC').trim();
  if (length < 1) return i18n.t('validation.nameTooShort');
  if (length > 64) return i18n.t('validation.nameTooLong');
};

/** Drops the fields without an error. */
const compact = <K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<K>;

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

export type LoginValues = { username: string; password: string };

/** Login only needs both fields filled in; the API decides whether they are right. */
export const validateLogin = ({ username, password }: LoginValues) =>
  compact<keyof LoginValues>({
    username: username ? undefined : i18n.t('validation.enterUsername'),
    password: password ? undefined : i18n.t('validation.enterPassword'),
  });

export type RegisterValues = {
  username: string;
  email: string;
  displayName: string;
  password: string;
  confirmPassword: string;
};

export const validateRegister = (values: RegisterValues) =>
  compact<keyof RegisterValues>({
    username: validateUsername(values.username),
    email: validateEmail(values.email),
    displayName: validateDisplayName(values.displayName),
    password: validatePassword(values.password, values),
    confirmPassword:
      values.confirmPassword === values.password ? undefined : i18n.t('validation.passwordsDiffer'),
  });

export type ChangePasswordValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** The current password only needs filling in: the API decides whether it is right. */
export const validateChangePassword = (values: ChangePasswordValues, names: PasswordNames) =>
  compact<keyof ChangePasswordValues>({
    currentPassword: values.currentPassword ? undefined : i18n.t('validation.enterPassword'),
    newPassword: validatePassword(values.newPassword, names),
    confirmPassword:
      values.confirmPassword === values.newPassword
        ? undefined
        : i18n.t('validation.passwordsDiffer'),
  });

export const MAX_TAGS = 10;

/** The API's tag pattern. Tags are stored lowercased. */
const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

/** Trims and lowercases tags and drops empty ones and duplicates, as the API does. */
export const normalizeTags = (tags: string[]): string[] => [
  ...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
];

export const validateTag = (tag: string): string | undefined => {
  if (!TAG_PATTERN.test(tag)) return i18n.t('validation.tagInvalid');
};

export const validateTags = (tags: string[]): string | undefined => {
  if (tags.length > MAX_TAGS) return i18n.t('validation.tooManyTags', { count: MAX_TAGS });
  return tags.map(validateTag).find(Boolean);
};

/** The API's limits on a product's variants: how many, and how long each may be. */
export const MAX_VARIANTS = 20;
export const MAX_VARIANT_LENGTH = 32;

/**
 * A product's variants as the API stores them: trimmed and in NFC, empty ones dropped, and
 * duplicates (ignoring case) merged into the first.
 */
export const normalizeVariants = (variants: string[]): string[] => {
  const seen = new Set<string>();
  return variants
    .map((variant) => variant.normalize('NFC').trim())
    .filter((variant) => {
      const key = variant.toLowerCase();
      if (!variant || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

/** Variants already normalized, as the API checks them. */
export const validateVariants = (variants: string[]): string | undefined => {
  if (variants.length > MAX_VARIANTS) {
    return i18n.t('validation.tooManyVariants', { count: MAX_VARIANTS });
  }
  if (variants.some((variant) => variant.length > MAX_VARIANT_LENGTH)) {
    return i18n.t('validation.variantTooLong', { count: MAX_VARIANT_LENGTH });
  }
};

/** The API's limit on memo titles, in UTF-16 code units (JavaScript string length). */
export const MAX_TITLE_LENGTH = 128;

export const validateTitle = (title: string): string | undefined => {
  if (title.trim().length < 3) return i18n.t('validation.titleTooShort');
  if (title.length > MAX_TITLE_LENGTH) {
    return i18n.t('validation.titleTooLong', { count: MAX_TITLE_LENGTH });
  }
};

/**
 * The API's limit on memo content, in UTF-16 code units (JavaScript string length): none takes
 * more than 3 bytes in utf8mb4, so this is the most its TEXT column (65535 bytes) can hold.
 */
export const MAX_CONTENT_LENGTH = 21845;

export const validateContent = (content: string): string | undefined => {
  if (content.trim().length < 3) return i18n.t('validation.contentTooShort');
  if (content.length > MAX_CONTENT_LENGTH) {
    return i18n.t('validation.contentTooLong', { count: MAX_CONTENT_LENGTH });
  }
};

/**
 * A title trimmed, and shortened to `room` if it is longer, without splitting a character made
 * of two code units (such as an emoji) in half.
 */
export const cutTitle = (title: string, room = MAX_TITLE_LENGTH): string => {
  const kept = title.trim();
  if (kept.length <= room) return kept;
  const lastCode = kept.charCodeAt(room - 1);
  const splitsPair = lastCode >= 0xd800 && lastCode <= 0xdbff;
  return kept.slice(0, splitsPair ? room - 1 : room).trimEnd();
};

/**
 * The title for a memo saved from another one's changes: `title (copy)`, in the user's
 * language and still within the API's limit. A title too long for the suffix is shortened first.
 */
export const copyTitle = (title: string): string => {
  const suffix = i18n.t('validation.copySuffix');
  return cutTitle(title, MAX_TITLE_LENGTH - suffix.length) + suffix;
};

export type MemoValues = { title: string; content: string; tags: string[] };

export const validateMemo = (values: MemoValues) =>
  compact<keyof MemoValues>({
    title: validateTitle(values.title),
    content: validateContent(values.content),
    tags: validateTags(values.tags),
  });

/**
 * A shopping list's title, description (in `content`) and tags, like the API checks them:
 * the title and tags as a memo's, while the description may be empty.
 */
export const validateShoppingList = (values: MemoValues) =>
  compact<keyof MemoValues>({
    title: validateTitle(values.title),
    content:
      values.content.length > MAX_CONTENT_LENGTH
        ? i18n.t('validation.descriptionTooLong', { count: MAX_CONTENT_LENGTH })
        : undefined,
    tags: validateTags(values.tags),
  });

/** The API's most for a price, in the currency's minor unit. */
export const MAX_PRICE_MINOR = 999_999_999;

/**
 * A number as typed ("12.50", "12,50", "1 299") in hundredths, thousandths and so on: as a whole
 * number of 10^-digits. Undefined for an empty field, null for one that isn't such a number, such
 * as one with more decimals than `digits`.
 */
const parseFixed = (text: string, digits: number): number | null | undefined => {
  const typed = text.replace(/\s/g, '');
  if (!typed) return undefined;
  const match = /^(\d+)(?:[.,](\d*))?$/.exec(typed);
  if (!match || (match[2] ?? '').length > digits) return null;
  return Number(match[1]) * 10 ** digits + Number((match[2] ?? '').padEnd(digits, '0') || 0);
};

/**
 * A price as typed, in the currency's major unit, in the minor unit the API takes; undefined for
 * an empty field, null for one that isn't a price, such as one with more decimals than the
 * currency has.
 */
export const parsePrice = (text: string, currency: string) =>
  parseFixed(text, currencyDigits(currency));

/**
 * A quantity as typed ("2", "0,73"); undefined for an empty field, null for one that isn't a
 * number with at most 2 decimals.
 */
export const parseQuantity = (text: string): number | null | undefined => {
  const hundredths = parseFixed(text, 2);
  return typeof hundredths === 'number' ? hundredths / 100 : hundredths;
};

/** The API's limits for an item's quantity. */
export const MIN_QUANTITY = 0.01;
export const MAX_QUANTITY = 9999.99;

/** An item's fields as its form holds them: the quantity and the unit price as typed. */
export type ItemValues = {
  name: string;
  quantity: string;
  description: string;
  variant: string;
  unitPrice: string;
};

const MAX_ITEM_DESCRIPTION_LENGTH = 256;

/** The length the API checks: trimmed and in NFC, as it stores the text. */
const storedLength = (text: string) => text.normalize('NFC').trim().length;

/**
 * A shopping list item's fields, as the API checks them (the name like a product's). The price
 * is checked in the major unit it is typed in, as the API's limit is in the minor unit.
 */
export const validateItem = (values: ItemValues, currency: string) => {
  const quantity = parseQuantity(values.quantity);
  const price = parsePrice(values.unitPrice, currency);
  return compact<keyof ItemValues>({
    name: validateCatalogName(values.name),
    quantity:
      quantity === null
        ? i18n.t('validation.quantityInvalid', { example: quantityInput(1.5) })
        : quantity !== undefined && quantity < MIN_QUANTITY
          ? i18n.t('validation.quantityTooLow', { min: quantityInput(MIN_QUANTITY) })
          : quantity !== undefined && quantity > MAX_QUANTITY
            ? i18n.t('validation.quantityTooHigh', { max: quantityInput(MAX_QUANTITY) })
            : undefined,
    description:
      storedLength(values.description) > MAX_ITEM_DESCRIPTION_LENGTH
        ? i18n.t('validation.descriptionTooLong', { count: MAX_ITEM_DESCRIPTION_LENGTH })
        : undefined,
    variant:
      storedLength(values.variant) > MAX_VARIANT_LENGTH
        ? i18n.t('validation.variantTooLong', { count: MAX_VARIANT_LENGTH })
        : undefined,
    unitPrice:
      price === null
        ? i18n.t('validation.priceInvalid', { example: priceInput(1250, currency) })
        : price !== undefined && price > MAX_PRICE_MINOR
          ? i18n.t('validation.priceTooHigh', { max: formatPrice(MAX_PRICE_MINOR, currency) })
          : undefined,
  });
};
