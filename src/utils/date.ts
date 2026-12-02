import type { AppLanguage } from '../types/fitness.ts';

/**
 * Formats a Date into local YYYY-MM-DD (avoiding UTC midnight shift bugs).
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays using calendar arithmetic.
 */
export function shiftLocalIsoDate(isoDate: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + deltaDays);
    return getLocalIsoDate(fallback);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day + deltaDays);
  return getLocalIsoDate(dt);
}

/**
 * Maps AppLanguage ('de' | 'en' | 'pt') to a BCP-47 locale tag for Intl formatting.
 */
export function getIntlLocale(language: AppLanguage): string {
  if (language === 'en') return 'en-US';
  if (language === 'pt') return 'pt-PT';
  return 'de-DE';
}
