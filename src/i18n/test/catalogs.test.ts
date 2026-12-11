import { describe, expect, it } from 'vitest';
import { resources } from '../i18n';

type Catalog = { [key: string]: string | Catalog };

/** Every text of a catalog, keyed by its dotted path. */
const flatten = (catalog: Catalog, prefix = ''): [string, string][] =>
  Object.entries(catalog).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix + key}.`),
  );

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

describe.each(Object.entries(resources))('the %s catalog', (language, { translation }) => {
  const texts = flatten(translation);

  it('has no empty texts', () => {
    expect(texts.filter(([, text]) => text.trim() === '').map(([key]) => key)).toEqual([]);
  });

  // i18next picks a plural form with Intl.PluralRules, so a key needs exactly the forms the
  // language has: English one and other, Polish one, few, many and other.
  it('has exactly the plural forms of its language', () => {
    const forms = [...new Intl.PluralRules(language).resolvedOptions().pluralCategories].sort();
    const pluralKeys = new Map<string, string[]>();
    for (const [key] of texts) {
      const match = PLURAL_SUFFIX.exec(key);
      if (!match) continue;
      const base = key.slice(0, match.index);
      pluralKeys.set(base, [...(pluralKeys.get(base) ?? []), match[1]]);
    }

    expect(pluralKeys.size).toBeGreaterThan(0);
    for (const [base, keyForms] of pluralKeys) {
      expect({ base, forms: keyForms.sort() }).toEqual({ base, forms });
    }
  });
});

/** A text's placeholders by name: `count` for `{{count}}` and `{{count, number}}`. */
const placeholders = (text: string) =>
  [...text.matchAll(/{{\s*(\w+)[^}]*}}/g)].map((match) => match[1]).sort();

/** Each key, plural forms merged under their base key, with the placeholders of its texts. */
const keysWithPlaceholders = (catalog: Catalog) => {
  const keys = new Map<string, Set<string>>();
  for (const [key, text] of flatten(catalog)) {
    const base = key.replace(PLURAL_SUFFIX, '');
    const names = keys.get(base) ?? new Set<string>();
    placeholders(text).forEach((name) => names.add(name));
    keys.set(base, names);
  }
  return Object.fromEntries([...keys].map(([key, names]) => [key, [...names].sort()]));
};

describe('the catalogs', () => {
  it('have the same keys, with the same placeholders, in every language', () => {
    const english = keysWithPlaceholders(resources.en.translation);
    for (const { translation } of Object.values(resources)) {
      expect(keysWithPlaceholders(translation)).toEqual(english);
    }
  });
});
