// Client-side checks that mirror the API's validation rules, so most mistakes are
// caught before a request. The API still validates everything; its 422 messages
// are shown the same way (see fieldErrors in api/errors.ts).

/** Field name to message, for the invalid fields only. */
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** bcrypt, which the API hashes passwords with, only uses the first 72 bytes. */
export const MAX_PASSWORD_BYTES = 72;

/** The API's email pattern. */
const EMAIL_PATTERN = /^(.+)@(.+)\.(.+)$/;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

/**
 * The API stores usernames in Unicode NFC and checks the length of that form, which can
 * differ from what was typed: 'e' plus a combining accent becomes one 'é'.
 */
export const validateUsername = (username: string): string | undefined => {
  const { length } = username.normalize('NFC');
  if (length < 3) return 'Please provide a username that is at least 3 characters long';
  if (length > 64) return 'Please provide a username that is at most 64 characters long';
};

export const validatePassword = (password: string): string | undefined => {
  if (password.length < 6) return 'Please provide a password that is at least 6 characters long';
  if (password.length > 72) return 'Please provide a password that is at most 72 characters long';
  if (byteLength(password) > MAX_PASSWORD_BYTES) {
    return 'Please provide a shorter password. It can be at most 72 bytes, and characters such as accented letters or emoji take more than one byte';
  }
};

/**
 * The API stores email addresses lowercased in Unicode NFC and checks the length of that
 * form, which can be longer than what was typed: 'İ' lowercases to 'i' plus a combining dot.
 */
export const validateEmail = (email: string): string | undefined => {
  if (!EMAIL_PATTERN.test(email)) return 'Please provide a valid email address';
  if (email.normalize('NFC').toLowerCase().length > 128) {
    return 'Please provide an email address that is at most 128 characters long';
  }
};

export const validateDisplayName = (displayName: string): string | undefined => {
  if (displayName.length > 64) {
    return 'Please provide a display name that is at most 64 characters long';
  }
};

/** Drops the fields without an error. */
const compact = <K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<K>;

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

export type LoginValues = { username: string; password: string };

/** Login only needs both fields filled in; the API decides whether they are right. */
export const validateLogin = ({ username, password }: LoginValues) =>
  compact<keyof LoginValues>({
    username: username ? undefined : 'Please enter your username',
    password: password ? undefined : 'Please enter your password',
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
    password: validatePassword(values.password),
    confirmPassword:
      values.confirmPassword === values.password ? undefined : 'The passwords do not match',
  });

export const MAX_TAGS = 10;

/** The API's tag pattern. Tags are stored lowercased. */
const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

/** Trims and lowercases tags and drops empty ones and duplicates, as the API does. */
export const normalizeTags = (tags: string[]): string[] => [
  ...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
];

export const validateTag = (tag: string): string | undefined => {
  if (!TAG_PATTERN.test(tag)) {
    return 'Tags may only contain letters, digits, "-" and "_", start with a letter or digit, and be at most 32 characters long';
  }
};

export const validateTags = (tags: string[]): string | undefined => {
  if (tags.length > MAX_TAGS) return `Please provide at most ${MAX_TAGS} tags`;
  return tags.map(validateTag).find(Boolean);
};

/** The API's limit on memo titles, in UTF-16 code units (JavaScript string length). */
export const MAX_TITLE_LENGTH = 128;

export const validateTitle = (title: string): string | undefined => {
  if (title.trim().length < 3) return 'Please provide a title that is at least 3 characters long';
  if (title.length > MAX_TITLE_LENGTH) {
    return `Please provide a title that is at most ${MAX_TITLE_LENGTH} characters long`;
  }
};

/**
 * The API's limit on memo content, in UTF-16 code units (JavaScript string length): none takes
 * more than 3 bytes in utf8mb4, so this is the most its TEXT column (65535 bytes) can hold.
 */
export const MAX_CONTENT_LENGTH = 21845;

export const validateContent = (content: string): string | undefined => {
  if (content.trim().length < 3) {
    return 'Please provide content that is at least 3 characters long';
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return `Please provide content that is at most ${MAX_CONTENT_LENGTH} characters long`;
  }
};

const COPY_SUFFIX = ' (copy)';

/**
 * The title for a memo saved from another one's changes: `title (copy)`, still within the
 * API's limit. A title too long for the suffix is shortened first, without splitting a
 * character made of two code units (such as an emoji) in half.
 */
export const copyTitle = (title: string): string => {
  const room = MAX_TITLE_LENGTH - COPY_SUFFIX.length;
  let kept = title.trim();
  if (kept.length > room) {
    const lastCode = kept.charCodeAt(room - 1);
    const splitsPair = lastCode >= 0xd800 && lastCode <= 0xdbff;
    kept = kept.slice(0, splitsPair ? room - 1 : room).trimEnd();
  }
  return kept + COPY_SUFFIX;
};

export type MemoValues = { title: string; content: string; tags: string[] };

export const validateMemo = (values: MemoValues) =>
  compact<keyof MemoValues>({
    title: validateTitle(values.title),
    content: validateContent(values.content),
    tags: validateTags(values.tags),
  });
