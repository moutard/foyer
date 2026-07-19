export interface RawAmountFields {
  amountCents?: number | string | null;
  amountEur?: number | string | null;
  amount?: number | string | null;
}

export function toNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const trimmed = value.replace(/\s/g, '').replace(/[€$£]/g, '');
  // French "1.234,56" or "1 234,56" vs English "1,234.56"
  let normalized = trimmed;
  const hasComma = normalized.includes(',');
  const hasDot = normalized.includes('.');
  if (hasComma && hasDot) {
    // Thousand sep + decimal: the last separator is the decimal.
    if (normalized.lastIndexOf(',') > normalized.lastIndexOf('.')) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = normalized.replace(',', '.');
  }
  normalized = normalized.replace(/[^\d.-]/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/**
 * Convert a model amount to integer cents.
 * Prefers amountCents. Falls back to amountEur/amount in euros.
 */
export function parseAmountToCents(raw: RawAmountFields): number | null {
  const centsRaw = toNumber(raw.amountCents);
  if (centsRaw != null && centsRaw > 0) {
    const eur = toNumber(raw.amountEur ?? raw.amount);
    if (eur != null && eur > 0) {
      const fromEur = Math.round(eur * 100);
      if (Math.abs(fromEur - Math.round(centsRaw)) <= 1) {
        return Math.round(centsRaw);
      }
      if (Math.abs(fromEur - Math.round(centsRaw * 100)) <= 1) {
        // amountCents was actually euros
        return fromEur;
      }
    }
    return Math.round(centsRaw);
  }

  const eurRaw = raw.amountEur ?? raw.amount;
  const eur = toNumber(eurRaw);
  if (eur == null || eur <= 0) return null;

  // String with explicit decimals → always euros.
  if (
    typeof eurRaw === 'string' &&
    /[.,]\d{1,2}$/.test(eurRaw.replace(/\s/g, '').replace(/[€$£]/g, ''))
  ) {
    return Math.round(eur * 100);
  }

  // Fractional number → euros (2.36).
  if (!Number.isInteger(eur)) {
    return Math.round(eur * 100);
  }

  // Integer without amountCents: treat as whole euros (51 → 5100).
  return Math.round(eur * 100);
}
