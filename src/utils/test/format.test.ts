import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n/i18n';
import { stubBrowserLanguages } from '../../test/browserLanguages';
import {
  currencyDigits,
  foldText,
  formatClock,
  formatDate,
  formatDateTime,
  formatDay,
  formatMinutes,
  formatPrice,
  formatTime,
  priceInput,
  userLabel,
} from '../format';

// In the browser's language: jsdom's is en-US, whatever the machine's locale. The time
// depends on the machine's time zone, so the expected texts are computed.
describe('formatDate', () => {
  it('formats an ISO date in the browser’s locale, with the full year', () => {
    const expected = new Date('2026-01-15T10:00:00.000Z').toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe(expected);
    expect(formatDate('2026-01-15T10:00:00.000Z')).toContain('2026');
  });
});

describe('formatDateTime', () => {
  it('formats an ISO date and time in the browser’s locale', () => {
    const iso = '2026-01-15T10:05:00.000Z';
    const expected = new Date(iso).toLocaleString('en-US', {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    expect(formatDateTime(iso)).toBe(expected);
    expect(formatDateTime(iso)).toContain('2026');
  });
});

describe('the screen saver’s time and date, and the times to start it after', () => {
  const date = new Date(2026, 11, 21, 14, 5);

  it('are written in English', () => {
    expect(formatTime(date)).toMatch(/^2:05\sPM$/);
    expect(formatDay(date)).toBe('Monday, December 21');
    expect([1, 30, 60, 240].map(formatMinutes)).toEqual([
      '1 minute',
      '30 minutes',
      '1 hour',
      '4 hours',
    ]);
  });

  it('are written in Polish', async () => {
    await i18n.changeLanguage('pl');

    expect(formatTime(date)).toBe('14:05');
    expect(formatDay(date)).toBe('poniedziałek, 21 grudnia');
    expect([1, 2, 30, 60, 240].map(formatMinutes)).toEqual([
      '1 minuta',
      '2 minuty',
      '30 minut',
      '1 godzina',
      '4 godziny',
    ]);
  });
});

describe('formatClock', () => {
  // A local time, so the texts don't depend on the machine's time zone.
  const date = new Date(2026, 11, 13, 14, 5);

  it('shows the day, short month and time without the year', () => {
    expect(formatClock(date)).toBe(
      date.toLocaleString('en-US', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }),
    );
    expect(formatClock(date)).toMatch(/^Dec 13, 2:05\sPM$/);
    expect(formatClock(new Date(2026, 11, 13, 9, 5))).toMatch(/^Dec 13, 9:05\sAM$/);
  });

  it('follows the app’s language', async () => {
    await i18n.changeLanguage('pl');

    expect(formatClock(date)).toBe('13 gru, 14:05');
  });
});

describe('userLabel', () => {
  it('shows the display name and username, or just the username', () => {
    expect(userLabel({ username: 'bob', displayName: 'Bob B' })).toBe('Bob B (@bob)');
    expect(userLabel({ username: 'carol', displayName: null })).toBe('@carol');
    expect(userLabel({ username: 'dan' })).toBe('@dan');
  });
});

describe('dates in the app’s language', () => {
  afterEach(() => vi.restoreAllMocks());

  it('writes dates in Polish when the app is in Polish', async () => {
    await i18n.changeLanguage('pl');

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('15 stycznia 2026');
  });

  it('writes English dates as the browser’s English does', () => {
    stubBrowserLanguages(['en-GB']);

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('15 January 2026');
  });

  it('writes English dates in English when the browser prefers a language the app lacks', () => {
    stubBrowserLanguages(['de-DE', 'en-US']);

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('January 15, 2026');
  });
});

describe('prices', () => {
  /** Intl puts no-break spaces in prices; plain ones read better here. */
  const spaced = (text: string) => text.replace(/\s/g, ' ');

  it('writes a price in the minor unit in the app’s language', async () => {
    expect(spaced(formatPrice(129999, 'PLN'))).toBe('PLN 1,299.99');
    expect(formatPrice(1250, 'USD')).toBe('$12.50');
    expect(priceInput(129999, 'PLN')).toBe('1299.99');

    await i18n.changeLanguage('pl');

    expect(spaced(formatPrice(129999, 'PLN'))).toBe('1299,99 zł');
    expect(priceInput(1250, 'PLN')).toBe('12,50');
  });

  it('knows currencies without a minor unit', () => {
    expect(currencyDigits('PLN')).toBe(2);
    expect(currencyDigits('JPY')).toBe(0);
    expect(formatPrice(1250, 'JPY')).toBe('¥1,250');
    expect(priceInput(1250, 'JPY')).toBe('1250');
  });
});

describe('foldText', () => {
  it('drops case and accents, keeping letters that don’t decompose, like the API', () => {
    expect(foldText('Crème BRÛLÉE')).toBe('creme brulee');
    expect(foldText('Łódź')).toBe('łodz');
  });
});
