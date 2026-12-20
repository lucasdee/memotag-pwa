import { describe, expect, it } from 'vitest';
import i18n from '../../i18n/i18n';
import { itemTotalMinor, listSummary, quantityText, unitPriceText, unitSymbol } from '../items';
import type { ShoppingListItem } from '../../api/types';

const makeItem = (overrides: Partial<ShoppingListItem>): ShoppingListItem => ({
  uuid: crypto.randomUUID(),
  name: 'Milk',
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
  createdAt: '2026-03-01T00:00:00.000Z',
  ...overrides,
});

describe('itemTotalMinor', () => {
  // The API's db tests total the same items (shopping-list-items.db.test.ts in memotag-api).
  it.each([
    [0.33, 1999, 660],
    [0.5, 1, 1],
    [0.29, 100, 29],
    [3, 250, 750],
    [9999.99, 999_999_999, 9_999_989_990_000],
    [2, null, null],
  ])('%d × %j minor units costs %j, rounded half up', (quantity, unitPriceMinor, total) => {
    expect(itemTotalMinor({ quantity, unitPriceMinor })).toBe(total);
  });
});

describe('listSummary', () => {
  it('totals the priced items, the checked ones apart, and counts those without a price', () => {
    expect(
      listSummary([
        makeItem({ quantity: 0.33, unitPriceMinor: 1999, checked: true }),
        makeItem({ quantity: 3, unitPriceMinor: 250 }),
        makeItem({ unitPriceMinor: null, checked: true }),
        makeItem({ unitPriceMinor: null }),
      ]),
    ).toEqual({ totalMinor: 1410, inCartMinor: 660, unpriced: 2 });
  });

  it('has no total while no item has a price', () => {
    expect(listSummary([])).toEqual({ totalMinor: null, inCartMinor: 0, unpriced: 0 });
    expect(listSummary([makeItem({ unitPriceMinor: null })]).totalMinor).toBeNull();
  });
});

describe('quantity and price texts', () => {
  it('writes units in English, plural where English inflects them', () => {
    expect(unitSymbol('PIECE')).toBe('pc');
    expect(quantityText(1, 'PIECE')).toBe('1 pc');
    expect(quantityText(2, 'PACK')).toBe('2 packs');
    expect(quantityText(0.73, 'KG')).toBe('0.73 kg');
    expect(quantityText(1250, 'M')).toBe('1,250 m');
    expect(unitPriceText(2499, 'PLN', 'KG')).toMatch(/^PLN\s24\.99\/kg$/);
  });

  it('writes them in Polish, with Polish decimals', async () => {
    await i18n.changeLanguage('pl');

    expect(quantityText(2, 'PIECE')).toBe('2 szt.');
    expect(quantityText(5, 'PACK')).toBe('5 opak.');
    expect(quantityText(0.73, 'L')).toBe('0,73 l');
    expect(unitPriceText(2499, 'PLN', 'KG')).toMatch(/^24,99\szł\/kg$/);
  });
});
