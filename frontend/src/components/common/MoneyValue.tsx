import type { Currency } from '@finance/shared';
import { useTranslation } from 'react-i18next';
import i18n, { resolveAppLanguage } from '../../i18n';
import { useChartPalette } from '../../theme/chartColors';

interface MoneyValueProps {
  cents: number;
  currency: Currency;
  signed?: boolean;
  /** Defaults to 0. Use 2 to show centimes (budget lines). */
  fractionDigits?: number;
  style?: React.CSSProperties;
}

const CURRENCY_SYMBOL: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
};

/** Currencies that keep their symbol before the amount in every app language. */
const SYMBOL_BEFORE: ReadonlySet<Currency> = new Set(['USD', 'GBP']);

function numberLocale(lng?: string): string {
  return resolveAppLanguage(lng ?? i18n.language) === 'en' ? 'en-GB' : 'fr-FR';
}

interface FormatMoneyOptions {
  /** Defaults to 0 (whole units). Use 2 for budget cents. */
  fractionDigits?: number;
}

/**
 * Locale-aware currency formatting via Intl.
 * - FR: narrow-space thousands (`653 099`), `€` after the amount
 * - EN: English grouping/separators
 * - `$` / `£` always before the amount
 */
export function formatMoney(
  cents: number,
  currency: Currency,
  lng?: string,
  options?: FormatMoneyOptions,
): string {
  const locale = numberLocale(lng);
  const digits = options?.fractionDigits ?? 0;
  const absolute = Math.abs(cents) / 100;
  const formattedNumber = new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(absolute);

  const symbol = CURRENCY_SYMBOL[currency];
  const nbsp = '\u00a0';

  if (SYMBOL_BEFORE.has(currency)) {
    return `${symbol}${formattedNumber}`;
  }

  // EUR (and any future “symbol after” currency) follows the app locale.
  if (resolveAppLanguage(lng ?? i18n.language) === 'fr') {
    return `${formattedNumber}${nbsp}${symbol}`;
  }

  return `${symbol}${formattedNumber}`;
}

export function MoneyValue({
  cents,
  currency,
  signed = false,
  fractionDigits = 0,
  style,
}: MoneyValueProps) {
  const { i18n: i18nInstance } = useTranslation();
  const { success, danger } = useChartPalette();
  const formatted = formatMoney(Math.abs(cents), currency, i18nInstance.language, { fractionDigits });
  const sign = cents > 0 ? '+' : cents < 0 ? '−' : '';
  const color = signed ? (cents > 0 ? success : cents < 0 ? danger : undefined) : undefined;

  return (
    <span style={{ color, fontVariantNumeric: 'tabular-nums', ...style }}>
      {signed && sign ? `${sign}${formatted}` : formatted}
    </span>
  );
}

export function formatPercent(pct: number | null, lng?: string): string {
  if (pct === null) {
    return '—';
  }
  const locale = numberLocale(lng);
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(pct);
}
