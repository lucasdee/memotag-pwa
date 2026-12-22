import { describe, expect, it } from 'vitest';
import i18n from '../../i18n/i18n';
import {
  MAX_TAGS,
  hasErrors,
  normalizeTags,
  normalizeVariants,
  validateVariants,
  validateContent,
  validateMemo,
  validateShoppingList,
  validateItem,
  parsePrice,
  parseQuantity,
  validateTag,
  validateTags,
  validateTitle,
  validateCatalogName,
  copyTitle,
  MAX_TITLE_LENGTH,
  MAX_CONTENT_LENGTH,
  validateDisplayName,
  validateEmail,
  validateLogin,
  validateChangePassword,
  validatePassword,
  validateRegister,
  validateUsername,
  validateVerificationCode,
  verificationCode,
} from '../validation';

describe('validateUsername', () => {
  it.each([
    ['ab', 'Please provide a username that is at least 3 characters long'],
    ['a'.repeat(65), 'Please provide a username that is at most 64 characters long'],
    ['abc', undefined],
    ['a'.repeat(64), undefined],
  ])('%s -> %s', (username, message) => {
    expect(validateUsername(username)).toBe(message);
  });
});

describe('validateUsername after Unicode NFC, like the API', () => {
  it.each([
    // 4 characters as typed: 'éé' in NFC.
    ['e and a combining accent, twice', 'e\u0301e\u0301', 'at least 3'],
    // 33 characters as typed: DEVANAGARI LETTER QA becomes two code points in NFC.
    ['33 letters QA', '\u0958'.repeat(33), 'at most 64'],
  ])('rejects %s', (_label, username, limit) => {
    expect(validateUsername(username)).toBe(
      `Please provide a username that is ${limit} characters long`,
    );
  });

  it('accepts 3 characters that NFC composes from 4', () => {
    expect(validateUsername('abe\u0301')).toBeUndefined();
  });
});

describe('validatePassword, as the API checks new passwords', () => {
  const alice = { username: 'alice', email: 'a.smith@example.com' };
  const check = (password: string, names = alice) => validatePassword(password, names);

  const KINDS =
    'Please provide a password with a lowercase letter, an uppercase letter, a digit and a symbol';
  const NAMES =
    "Please provide a password that doesn't contain your username or the first part of your email address";

  it.each([
    [
      '11 characters',
      'Short-Pw-1!',
      'Please provide a password that is at least 12 characters long',
    ],
    [
      '73 characters',
      `Aa1-${'a'.repeat(69)}`,
      'Please provide a password that is at most 72 characters long',
    ],
    ['no lowercase letter', 'CORRECT-HORSE-7', KINDS],
    ['no uppercase letter', 'correct-horse-7', KINDS],
    ['no digit', 'Correct-Horse-Seven', KINDS],
    ['no symbol', 'CorrectHorse7', KINDS],
    ['a non-Latin digit only', 'Correct-Horse-٧', KINDS],
    ['the username', 'Hi-alice-2024', NAMES],
    ['the username in other cases', 'Hi-ALICE-2024', NAMES],
    ['the email’s local part', 'A.Smith-2024!', NAMES],
  ])('rejects one with %s', (_label, password, message) => {
    expect(check(password)).toBe(message);
  });

  it.each([
    ['one of each kind, 12 characters', 'Correct-Hor7'],
    ['Polish letters as the lowercase and uppercase ones', 'ŁÓDŹ-zażółć-9'],
    ['a space as the symbol', 'Correct Horse 7'],
    ['72 characters', `Aa1-${'a'.repeat(68)}`],
  ])('accepts one with %s', (_label, password) => {
    expect(check(password)).toBeUndefined();
  });

  it('rejects passwords over 72 bytes even within 72 characters', () => {
    // "ą" takes 2 bytes in UTF-8: 40 characters, 80 bytes.
    expect(check(`Ą1-${'ą'.repeat(37)}`)).toMatch(/at most 72 bytes/);
    // 2 + 1 + 1 + 34 × 2 = 72 bytes.
    expect(check(`Ą1-${'ą'.repeat(34)}`)).toBeUndefined();
  });

  it('compares the username in Unicode NFC, as the API stores it', () => {
    // The username's accent is one code point; the password spells it with a combining one.
    expect(check('Hi-Rene\u0301-2024', { username: 'Ren\u00e9', email: 'x@example.com' })).toBe(
      NAMES,
    );
  });

  it('ignores an email local part shorter than 3 characters, and an email without an @', () => {
    expect(check('Correct-Horse-7', { username: 'bob', email: 'co@example.com' })).toBeUndefined();
    expect(check('Correct-Horse-7', { username: 'bob', email: 'correct' })).toBeUndefined();
  });
});

describe('validateVerificationCode', () => {
  it.each(['12345678', '00000000', '1234 5678', ' 12345678 '])('accepts %j', (code) => {
    expect(validateVerificationCode(code)).toBeUndefined();
  });

  it.each(['', '1234567', '123456789', '1234567a', '١٢٣٤٥٦٧٨'])(
    'refuses %j, like the API',
    (code) => {
      expect(validateVerificationCode(code)).toBe('Please provide the 8-digit code');
    },
  );

  it('sends the code without the spaces it was pasted with', () => {
    expect(verificationCode(' 1234 5678 ')).toBe('12345678');
  });
});

describe('validateEmail', () => {
  it.each([
    ['', 'Please provide a valid email address'],
    ['alice', 'Please provide a valid email address'],
    ['alice@example', 'Please provide a valid email address'],
    [
      `${'a'.repeat(120)}@example.com`,
      'Please provide an email address that is at most 128 characters long',
    ],
    ['alice@example.com', undefined],
  ])('%s -> %s', (email, message) => {
    expect(validateEmail(email)).toBe(message);
  });

  describe('counts the address as the API stores it, lowercased in NFC', () => {
    const domain = '@example.com';
    const at128 = (first: string) =>
      first + 'a'.repeat(128 - domain.length - first.length) + domain;

    it('rejects 128 characters that lowercasing makes 129', () => {
      // 'İ' (U+0130) lowercases to 'i' plus a combining dot.
      const email = at128('İ');
      expect(email).toHaveLength(128);

      expect(validateEmail(email)).toBe(
        'Please provide an email address that is at most 128 characters long',
      );
    });

    it('accepts 128 characters in uppercase', () => {
      expect(validateEmail(at128('A'))).toBeUndefined();
    });

    it('accepts 129 characters that NFC composes into 128', () => {
      // 'e' plus a combining acute accent becomes one 'é'.
      const email = 'é' + at128('').slice(1);
      expect(email).toHaveLength(129);

      expect(validateEmail(email)).toBeUndefined();
    });
  });
});

describe('validateDisplayName', () => {
  it('allows an empty name and up to 64 characters', () => {
    expect(validateDisplayName('')).toBeUndefined();
    expect(validateDisplayName('a'.repeat(64))).toBeUndefined();
    expect(validateDisplayName('a'.repeat(65))).toBe(
      'Please provide a display name that is at most 64 characters long',
    );
  });
});

describe('validateCatalogName', () => {
  it('checks the name as the API stores it: trimmed, in NFC, 1 to 64 characters', () => {
    expect(validateCatalogName(' Milk ')).toBeUndefined();
    expect(validateCatalogName('m'.repeat(64))).toBeUndefined();
    expect(validateCatalogName('   ')).toBe(
      'Please provide a name that is at least 1 character long',
    );
    expect(validateCatalogName(`  ${'m'.repeat(64)}  `)).toBeUndefined();
    // 64 characters as typed, 192 in NFC.
    expect(validateCatalogName('\uFB2C'.repeat(64))).toBe(
      'Please provide a name that is at most 64 characters long',
    );
  });
});

describe('validateLogin', () => {
  it('only requires both fields', () => {
    expect(validateLogin({ username: '', password: '' })).toEqual({
      username: 'Please enter your username',
      password: 'Please enter your password',
    });
    expect(validateLogin({ username: 'a', password: 'b' })).toEqual({});
  });
});

describe('validateRegister', () => {
  const valid = {
    username: 'alice',
    email: 'alice@example.com',
    displayName: '',
    password: 'Correct-Horse-7',
    confirmPassword: 'Correct-Horse-7',
  };

  it('accepts valid values', () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it('checks the password against the username and email being registered', () => {
    expect(
      validateRegister({ ...valid, password: 'Hi-alice-2024', confirmPassword: 'Hi-alice-2024' }),
    ).toEqual({ password: expect.stringMatching(/doesn't contain your username/) });
  });

  it('reports every invalid field', () => {
    expect(
      validateRegister({
        username: 'a',
        email: 'nope',
        displayName: 'x'.repeat(65),
        password: '123',
        confirmPassword: '1234',
      }),
    ).toEqual({
      username: expect.stringMatching(/at least 3/),
      email: 'Please provide a valid email address',
      displayName: expect.stringMatching(/at most 64/),
      password: expect.stringMatching(/at least 12/),
      confirmPassword: 'The passwords do not match',
    });
  });
});

describe('validateChangePassword', () => {
  const alice = { username: 'alice', email: 'alice@example.com' };
  const valid = {
    currentPassword: 'old',
    newPassword: 'Battery-Staple-9',
    confirmPassword: 'Battery-Staple-9',
  };

  it('accepts any current password, which only the API can check', () => {
    expect(validateChangePassword(valid, alice)).toEqual({});
  });

  it('reports every invalid field', () => {
    expect(
      validateChangePassword(
        { currentPassword: '', newPassword: 'Hi-alice-2024', confirmPassword: 'other' },
        alice,
      ),
    ).toEqual({
      currentPassword: 'Please enter your password',
      newPassword: expect.stringMatching(/doesn't contain your username/),
      confirmPassword: 'The passwords do not match',
    });
  });
});

describe('hasErrors', () => {
  it('is true when any field has an error', () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ username: 'x' })).toBe(true);
  });
});

describe('normalizeTags', () => {
  it('trims, lowercases and de-duplicates, dropping empty tags', () => {
    expect(normalizeTags([' Home ', 'home', 'WORK', '', '  '])).toEqual(['home', 'work']);
  });
});

describe('normalizeVariants', () => {
  it('trims and merges duplicates ignoring case into the first, dropping empty ones', () => {
    expect(normalizeVariants([' 35 l', '60 l', '60 L', '', '  ', '120 l'])).toEqual([
      '35 l',
      '60 l',
      '120 l',
    ]);
  });
});

describe('validateVariants', () => {
  it('takes up to 20 variants of up to 32 characters, worded as the API words them', () => {
    const many = Array.from({ length: 20 }, (_, i) => `${i} l`);
    expect(validateVariants([])).toBeUndefined();
    expect(validateVariants([...many.slice(1), 'v'.repeat(32)])).toBeUndefined();
    expect(validateVariants([...many, '20 l'])).toBe('Please provide at most 20 variants');
    expect(validateVariants(['v'.repeat(33)])).toBe(
      'Please provide a variant that is at most 32 characters long',
    );
  });
});

describe('validateTag', () => {
  it.each(['a', 'home', 'to-do', 'v1_2', 'A'.repeat(32)])('accepts %s', (tag) => {
    expect(validateTag(tag)).toBeUndefined();
  });

  it.each(['', '-start', '_start', 'has space', 'ąę', 'a'.repeat(33)])('rejects "%s"', (tag) => {
    expect(validateTag(tag)).toMatch(/^Tags may only contain/);
  });
});

describe('validateTags', () => {
  it(`allows up to ${MAX_TAGS} valid tags`, () => {
    expect(validateTags([])).toBeUndefined();
    expect(validateTags(Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`))).toBeUndefined();
  });

  it('rejects too many tags or an invalid one', () => {
    expect(validateTags(Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`))).toBe(
      'Please provide at most 10 tags',
    );
    expect(validateTags(['ok', 'not ok'])).toMatch(/^Tags may only contain/);
  });
});

describe('validateTitle and validateContent', () => {
  it.each([
    ['ab', 'Please provide a title that is at least 3 characters long'],
    ['  ab  ', 'Please provide a title that is at least 3 characters long'],
    ['a'.repeat(129), 'Please provide a title that is at most 128 characters long'],
    ['abc', undefined],
    ['a'.repeat(128), undefined],
  ])('title %s -> %s', (title, message) => {
    expect(validateTitle(title)).toBe(message);
  });

  it.each([
    ['ab', 'Please provide content that is at least 3 characters long'],
    ['a'.repeat(21846), 'Please provide content that is at most 21845 characters long'],
    // An emoji is two UTF-16 code units, as the API counts it.
    ['😀'.repeat(10923), 'Please provide content that is at most 21845 characters long'],
    ['abc', undefined],
    ['a'.repeat(21845), undefined],
  ])('content of length %#', (content, message) => {
    expect(validateContent(content)).toBe(message);
  });
});

describe('validateMemo', () => {
  it('reports each invalid field', () => {
    expect(validateMemo({ title: 'Plan', content: 'Things to do', tags: ['home'] })).toEqual({});
    expect(validateMemo({ title: '', content: '', tags: ['bad tag'] })).toEqual({
      title: expect.stringMatching(/title/),
      content: expect.stringMatching(/content/),
      tags: expect.stringMatching(/^Tags may only contain/),
    });
  });
});

describe('validateShoppingList', () => {
  it('checks the title and tags like a memo, but takes any description up to the limit', () => {
    expect(validateShoppingList({ title: 'Food', content: '', tags: [] })).toEqual({});
    expect(
      validateShoppingList({ title: 'Food', content: 'a'.repeat(MAX_CONTENT_LENGTH), tags: [] }),
    ).toEqual({});
    expect(
      validateShoppingList({
        title: '',
        content: 'a'.repeat(MAX_CONTENT_LENGTH + 1),
        tags: ['bad tag'],
      }),
    ).toEqual({
      title: expect.stringMatching(/title/),
      content: `Please provide a description that is at most ${MAX_CONTENT_LENGTH} characters long`,
      tags: expect.stringMatching(/^Tags may only contain/),
    });
  });
});

describe('copyTitle', () => {
  it('adds “(copy)” to the trimmed title', () => {
    expect(copyTitle('  Groceries ')).toBe('Groceries (copy)');
  });

  it('shortens a title that leaves no room, staying within the limit', () => {
    const copy = copyTitle('a'.repeat(MAX_TITLE_LENGTH));

    expect(copy).toBe(`${'a'.repeat(MAX_TITLE_LENGTH - 7)} (copy)`);
    expect(validateTitle(copy)).toBeUndefined();
  });

  it('keeps a title that just fits whole', () => {
    const title = 'a'.repeat(MAX_TITLE_LENGTH - 7);

    expect(copyTitle(title)).toBe(`${title} (copy)`);
  });

  it('drops a space left at the end by shortening', () => {
    const title = `${'a'.repeat(MAX_TITLE_LENGTH - 8)} ${'b'.repeat(10)}`;

    expect(copyTitle(title)).toBe(`${'a'.repeat(MAX_TITLE_LENGTH - 8)} (copy)`);
  });

  it('does not split an emoji in half', () => {
    const title = `${'a'.repeat(MAX_TITLE_LENGTH - 8)}😀${'b'.repeat(10)}`;

    // The emoji's first half would have been the last character kept; neither half is.
    expect(copyTitle(title)).toBe(`${'a'.repeat(MAX_TITLE_LENGTH - 8)} (copy)`);
  });
});

describe('in Polish', () => {
  it('words the messages in Polish, with Polish plurals and numbers', async () => {
    await i18n.changeLanguage('pl');

    expect(validateTitle('a'.repeat(MAX_TITLE_LENGTH + 1))).toBe(
      'Tytuł może mieć najwyżej 128 znaków',
    );
    expect(validateTitle('ab')).toBe('Tytuł musi mieć co najmniej 3 znaki');
    expect(validateContent('a'.repeat(MAX_CONTENT_LENGTH + 1))).toBe(
      'Treść może mieć najwyżej 21\u00a0845 znaków',
    );
    expect(validateTags(Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`))).toBe(
      'Możesz dodać najwyżej 10 tagów',
    );
    const item = { name: 'Mleko', description: '', variant: '', unitPrice: '' };
    expect(validateItem({ ...item, quantity: '0' }, 'PLN').quantity).toBe(
      'Ilość musi wynosić co najmniej 0,01',
    );
    expect(validateItem({ ...item, quantity: 'dwa' }, 'PLN').quantity).toBe('Podaj ilość, np. 1,5');
    expect(validateVariants(Array.from({ length: 21 }, (_, i) => `${i} l`))).toBe(
      'Możesz dodać najwyżej 20 wariantów',
    );
    expect(validateItem({ ...item, quantity: '1', variant: 'v'.repeat(33) }, 'PLN').variant).toBe(
      'Wariant może mieć najwyżej 32 znaki',
    );
  });

  it('titles a copy in Polish', async () => {
    await i18n.changeLanguage('pl');

    expect(copyTitle('Zakupy')).toBe('Zakupy (kopia)');
  });
});

describe('parsePrice', () => {
  it.each<[string, string, number | null | undefined]>([
    ['', 'PLN', undefined],
    ['  ', 'PLN', undefined],
    ['0', 'PLN', 0],
    ['12', 'PLN', 1200],
    ['12.5', 'PLN', 1250],
    ['12,50', 'PLN', 1250],
    ['12.', 'PLN', 1200],
    ['1 299,99', 'PLN', 129999],
    ['12.505', 'PLN', null],
    ['-1', 'PLN', null],
    ['1.299,99', 'PLN', null],
    ['twelve', 'PLN', null],
    ['1250', 'JPY', 1250],
    ['12.5', 'JPY', null],
  ])('%j in %s -> %j', (text, currency, minor) => {
    expect(parsePrice(text, currency)).toBe(minor);
  });
});

describe('parseQuantity', () => {
  it.each([
    ['', undefined],
    ['2', 2],
    ['0,73', 0.73],
    [' 1.5 ', 1.5],
    ['0.29', 0.29],
    ['1 250', 1250],
    ['1.005', null],
    ['2 l', null],
    ['-1', null],
  ])('%j -> %j', (text, quantity) => {
    expect(parseQuantity(text)).toBe(quantity);
  });
});

describe('validateItem', () => {
  const values = {
    name: ' Milk ',
    quantity: '2',
    description: '',
    variant: ' 60 l ',
    unitPrice: '3,49',
  };

  it('reports each invalid field as the API would, in the length it stores', () => {
    expect(validateItem(values, 'PLN')).toEqual({});
    expect(validateItem({ ...values, quantity: '' }, 'PLN')).toEqual({});
    expect(
      validateItem(
        {
          name: '  ',
          quantity: '2 l',
          description: 'a'.repeat(257),
          variant: ` ${'v'.repeat(33)} `,
          unitPrice: '1.234',
        },
        'PLN',
      ),
    ).toEqual({
      name: 'Please provide a name that is at least 1 character long',
      quantity: 'Please provide a quantity such as 1.5',
      description: 'Please provide a description that is at most 256 characters long',
      variant: 'Please provide a variant that is at most 32 characters long',
      unitPrice: 'Please provide a price such as 12.50',
    });
  });

  it('takes quantities within the API’s limits, worded as it words them', () => {
    expect(validateItem({ ...values, quantity: '0,01' }, 'PLN')).toEqual({});
    expect(validateItem({ ...values, quantity: '9999,99' }, 'PLN')).toEqual({});
    expect(validateItem({ ...values, quantity: '0' }, 'PLN').quantity).toBe(
      'Please provide a quantity of at least 0.01',
    );
    expect(validateItem({ ...values, quantity: '10000' }, 'PLN').quantity).toBe(
      'Please provide a quantity of at most 9999.99',
    );
  });

  it('takes prices up to the API’s limit, given in the major unit', () => {
    expect(validateItem({ ...values, unitPrice: '9999999,99' }, 'PLN')).toEqual({});
    expect(validateItem({ ...values, unitPrice: '10000000' }, 'PLN').unitPrice).toMatch(
      /^Please provide a price of at most PLN\s9,999,999\.99$/,
    );
  });
});
