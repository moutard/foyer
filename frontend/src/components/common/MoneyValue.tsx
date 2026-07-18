import type { Currency } from '@finance/shared';
import { SUCCESS_COLOR, DANGER_COLOR } from '../../theme/chartColors';

interface MoneyValueProps {
  cents: number;
  currency: Currency;
  signed?: boolean;
  style?: React.CSSProperties;
}

export function formatMoney(cents: number, currency: Currency): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function MoneyValue({ cents, currency, signed = false, style }: MoneyValueProps) {
  const formatted = formatMoney(Math.abs(cents), currency);
  const sign = cents > 0 ? '+' : cents < 0 ? '-' : '';
  const color = signed ? (cents > 0 ? SUCCESS_COLOR : cents < 0 ? DANGER_COLOR : undefined) : undefined;

  return <span style={{ color, fontVariantNumeric: 'tabular-nums', ...style }}>{signed ? `${sign}${formatted}` : formatted}</span>;
}

export function formatPercent(pct: number | null): string {
  if (pct === null) {
    return '—';
  }
  const sign = pct > 0 ? '+' : '';
  return `${sign}${(pct * 100).toFixed(2)}%`;
}
