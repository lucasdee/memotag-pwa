// The icons a shopping category can show: the API stores one of its CategoryIcon keys, and each
// key has a drawing here. They are single-colour, painted in the text colour by `CategoryLabel`.

import i18n from '../i18n/i18n';
import type { CategoryIcon } from '../api/types';
import alcohol from '../assets/categoryIcons/alcohol.svg';
import baby from '../assets/categoryIcons/baby.svg';
import baking from '../assets/categoryIcons/baking.svg';
import bread from '../assets/categoryIcons/bread.svg';
import cannedPreserves from '../assets/categoryIcons/canned-preserves.svg';
import coffeeTea from '../assets/categoryIcons/coffee-tea.svg';
import coldCuts from '../assets/categoryIcons/cold-cuts.svg';
import cosmeticsHygiene from '../assets/categoryIcons/cosmetics-hygiene.svg';
import dairy from '../assets/categoryIcons/dairy.svg';
import drinks from '../assets/categoryIcons/drinks.svg';
import electronics from '../assets/categoryIcons/electronics.svg';
import fishSeafood from '../assets/categoryIcons/fish-seafood.svg';
import frozen from '../assets/categoryIcons/frozen.svg';
import fruit from '../assets/categoryIcons/fruit.svg';
import householdChemicals from '../assets/categoryIcons/household-chemicals.svg';
import meat from '../assets/categoryIcons/meat.svg';
import oilsVinegars from '../assets/categoryIcons/oils-vinegars.svg';
import paperProducts from '../assets/categoryIcons/paper-products.svg';
import pastaRiceGrains from '../assets/categoryIcons/pasta-rice-grains.svg';
import pets from '../assets/categoryIcons/pets.svg';
import readyMeals from '../assets/categoryIcons/ready-meals.svg';
import saltySnacks from '../assets/categoryIcons/salty-snacks.svg';
import saucesCondiments from '../assets/categoryIcons/sauces-condiments.svg';
import spices from '../assets/categoryIcons/spices.svg';
import sweets from '../assets/categoryIcons/sweets.svg';
import vegetables from '../assets/categoryIcons/vegetables.svg';

/**
 * Each icon's drawing, by its URL (Vite inlines files this small), in the order the picker offers
 * them: roughly the aisles of a shop. `tsc` fails here when the API has an icon this lacks.
 */
export const ICON_FILES = {
  FRUIT: fruit,
  VEGETABLES: vegetables,
  BREAD: bread,
  DAIRY: dairy,
  MEAT: meat,
  COLD_CUTS: coldCuts,
  FISH_SEAFOOD: fishSeafood,
  FROZEN: frozen,
  PASTA_RICE_GRAINS: pastaRiceGrains,
  BAKING: baking,
  CANNED_PRESERVES: cannedPreserves,
  SPICES: spices,
  SAUCES_CONDIMENTS: saucesCondiments,
  OILS_VINEGARS: oilsVinegars,
  SWEETS: sweets,
  SALTY_SNACKS: saltySnacks,
  COFFEE_TEA: coffeeTea,
  DRINKS: drinks,
  ALCOHOL: alcohol,
  READY_MEALS: readyMeals,
  HOUSEHOLD_CHEMICALS: householdChemicals,
  COSMETICS_HYGIENE: cosmeticsHygiene,
  PAPER_PRODUCTS: paperProducts,
  BABY: baby,
  PETS: pets,
  ELECTRONICS: electronics,
} as const satisfies Record<CategoryIcon, string>;

/** The icons a category can have, in the order the picker offers them. */
export const CATEGORY_ICONS = Object.keys(ICON_FILES) as CategoryIcon[];

/** What each icon shows, for the picker and screen readers. */
const ICON_LABELS = {
  FRUIT: 'categoryIcons.FRUIT',
  VEGETABLES: 'categoryIcons.VEGETABLES',
  BREAD: 'categoryIcons.BREAD',
  DAIRY: 'categoryIcons.DAIRY',
  MEAT: 'categoryIcons.MEAT',
  COLD_CUTS: 'categoryIcons.COLD_CUTS',
  FISH_SEAFOOD: 'categoryIcons.FISH_SEAFOOD',
  FROZEN: 'categoryIcons.FROZEN',
  PASTA_RICE_GRAINS: 'categoryIcons.PASTA_RICE_GRAINS',
  BAKING: 'categoryIcons.BAKING',
  CANNED_PRESERVES: 'categoryIcons.CANNED_PRESERVES',
  SPICES: 'categoryIcons.SPICES',
  SAUCES_CONDIMENTS: 'categoryIcons.SAUCES_CONDIMENTS',
  OILS_VINEGARS: 'categoryIcons.OILS_VINEGARS',
  SWEETS: 'categoryIcons.SWEETS',
  SALTY_SNACKS: 'categoryIcons.SALTY_SNACKS',
  COFFEE_TEA: 'categoryIcons.COFFEE_TEA',
  DRINKS: 'categoryIcons.DRINKS',
  ALCOHOL: 'categoryIcons.ALCOHOL',
  READY_MEALS: 'categoryIcons.READY_MEALS',
  HOUSEHOLD_CHEMICALS: 'categoryIcons.HOUSEHOLD_CHEMICALS',
  COSMETICS_HYGIENE: 'categoryIcons.COSMETICS_HYGIENE',
  PAPER_PRODUCTS: 'categoryIcons.PAPER_PRODUCTS',
  BABY: 'categoryIcons.BABY',
  PETS: 'categoryIcons.PETS',
  ELECTRONICS: 'categoryIcons.ELECTRONICS',
} as const satisfies Record<CategoryIcon, string>;

/** What an icon shows: "Fruit", "Owoce". */
export const iconLabel = (icon: CategoryIcon) => i18n.t(ICON_LABELS[icon]);
