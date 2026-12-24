// What a shopping list item counts and costs, and how that is written. The totals mirror the
// API's (`countsByList` in memotag-api): each item costs its quantity times its unit price,
// rounded half up to the currency's minor unit, and a list adds these up.

import i18n from '../i18n/i18n';
import { formatPrice, formatQuantity } from './format';
import type { ItemUnit, ShoppingListItem } from '../api/types';

/**
 * Each unit's symbol, plural where the language inflects it (pc, pcs), in the order the pickers
 * offer them. `tsc` fails here when the API has a unit this lacks.
 */
const UNIT_SYMBOLS = {
  PIECE: 'units.PIECE',
  KG: 'units.KG',
  L: 'units.L',
  PACK: 'units.PACK',
  M: 'units.M',
} as const satisfies Record<ItemUnit, string>;

/** The units an item can be counted in, in the order the pickers offer them. */
export const ITEM_UNITS = Object.keys(UNIT_SYMBOLS) as ItemUnit[];

/** A unit's symbol for this many of it: "pc", "pcs", "kg", "szt.". */
export const unitSymbol = (unit: ItemUnit, count = 1) => i18n.t(UNIT_SYMBOLS[unit], { count });

/**
 * An item's name with its variant, if it has one ("Bin bags · 60 l"), so that two variants of a
 * product on the same list can be told apart wherever an item is named.
 */
export const itemLabel = ({ name, variant }: Pick<ShoppingListItem, 'name' | 'variant'>) =>
  variant ? `${name} · ${variant}` : name;

/** A quantity with its unit: "2 pcs", "0,73 kg". */
export const quantityText = (quantity: number, unit: ItemUnit) =>
  i18n.t('items.quantityValue', {
    amount: formatQuantity(quantity),
    unit: unitSymbol(unit, quantity),
  });

/** A price per unit: "24,99 zł/kg". */
export const unitPriceText = (minor: number, currency: string, unit: ItemUnit) =>
  i18n.t('items.perUnit', { price: formatPrice(minor, currency), unit: unitSymbol(unit) });

/**
 * What an item costs in the currency's minor unit, or null without a price. The quantity is
 * counted in hundredths, so the product is a whole number, and one ending in half a minor unit is
 * exact in binary: Math.round rounds it up, as MySQL's ROUND does in the API.
 */
export const itemTotalMinor = ({
  quantity,
  unitPriceMinor,
}: Pick<ShoppingListItem, 'quantity' | 'unitPriceMinor'>) =>
  unitPriceMinor === null ? null : Math.round((Math.round(quantity * 100) * unitPriceMinor) / 100);

/**
 * What is said about an item after its name: its quantity, unit price and note, or an empty value
 * for one that goes without saying.
 */
export const itemDetails = (
  { quantity, unit, unitPriceMinor, description }: ShoppingListItem,
  currency: string,
) => [
  // One piece is what an item is unless told otherwise, and for one unit the price is the cost.
  !(quantity === 1 && unit === 'PIECE') && quantityText(quantity, unit),
  unitPriceMinor !== null && quantity !== 1 && unitPriceText(unitPriceMinor, currency, unit),
  description,
];

/** What a list's items cost: all of them, the checked ones, and how many have no price. */
export type ListSummary = {
  /** The priced items together; null if none has a price. */
  totalMinor: number | null;
  /** The checked priced items together. */
  inCartMinor: number;
  /** How many items have no price. */
  unpriced: number;
};

export const listSummary = (items: ShoppingListItem[]): ListSummary =>
  items.reduce<ListSummary>(
    (summary, item) => {
      const cost = itemTotalMinor(item);
      if (cost === null) return { ...summary, unpriced: summary.unpriced + 1 };
      return {
        totalMinor: (summary.totalMinor ?? 0) + cost,
        inCartMinor: summary.inCartMinor + (item.checked ? cost : 0),
        unpriced: summary.unpriced,
      };
    },
    { totalMinor: null, inCartMinor: 0, unpriced: 0 },
  );
