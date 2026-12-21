import type { UserSummary } from '../api/types';
import { currentLanguage } from '../i18n/i18n';
import { formattingLocale } from '../i18n/languagePreference';

/**
 * The locale for dates and prices: the app's language, as the user's browser writes it (see
 * formattingLocale).
 */
const dateLocale = () => formattingLocale(currentLanguage(), navigator.languages);

/** A date from the API (ISO string) in the app's language, e.g. "26 November 2026". */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

/** A date and time (ISO string) in the app's language, e.g. "26 November 2026 at 14:05". */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), { dateStyle: 'long', timeStyle: 'short' });

/**
 * The top bar's clock: day, short month and time in the app's language, e.g. "13 Dec, 14:05".
 * The hour has no leading zero, which American English doesn't write ("Dec 13, 9:05 AM").
 */
export const formatClock = (date: Date) =>
  date.toLocaleString(dateLocale(), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** The screen saver's clock: the time in the app's language, e.g. "14:05". */
export const formatTime = (date: Date) =>
  date.toLocaleTimeString(dateLocale(), { hour: 'numeric', minute: '2-digit' });

/** The screen saver's date: weekday, day and month in the app's language, e.g. "Monday 21 December". */
export const formatDay = (date: Date) =>
  date.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

/** A number of minutes, or of whole hours from 60 on, in the app's language, e.g. "5 minutes". */
export const formatMinutes = (minutes: number) =>
  new Intl.NumberFormat(dateLocale(), {
    style: 'unit',
    unit: minutes < 60 ? 'minute' : 'hour',
    unitDisplay: 'long',
  }).format(minutes < 60 ? minutes : minutes / 60);

/** How another user is shown: "Display Name (@username)", or "@username". */
export const userLabel = ({
  username,
  displayName,
}: Pick<UserSummary, 'username' | 'displayName'>) =>
  displayName ? `${displayName} (@${username})` : `@${username}`;

/** How many digits the currency's minor unit has: 2 for PLN (grosze), 0 for JPY. */
export const currencyDigits = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits ?? 2;

/** A price in the currency's minor unit, as the app's language writes it: "12,50 zł", "$12.50". */
export const formatPrice = (minor: number, currency: string) =>
  new Intl.NumberFormat(dateLocale(), { style: 'currency', currency }).format(
    minor / 10 ** currencyDigits(currency),
  );

/** A price in the minor unit as a price field shows it, without the currency: "12,50", "12.50". */
export const priceInput = (minor: number, currency: string) => {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat(dateLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  }).format(minor / 10 ** digits);
};

/** An item's quantity as the app's language writes it, with its decimals only: "2", "0,73". */
export const formatQuantity = (quantity: number) =>
  new Intl.NumberFormat(dateLocale(), { maximumFractionDigits: 2 }).format(quantity);

/** A quantity as a quantity field shows it, without grouping: "1250", "0,5". */
export const quantityInput = (quantity: number) =>
  new Intl.NumberFormat(dateLocale(), { maximumFractionDigits: 2, useGrouping: false }).format(
    quantity,
  );

/**
 * Text as the API's searches and unique names compare it: without case or accents. Like there,
 * letters that don't decompose, such as ł, stay themselves.
 */
export const foldText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
