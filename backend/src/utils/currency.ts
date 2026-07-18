import { and, desc, eq, lte } from 'drizzle-orm';
import type { Currency } from '@finance/shared';
import { db } from '../db/client';
import { exchangeRates } from '../db/schema';
import { AppError } from './AppError';

/**
 * Every stored rate uses EUR as the pivot base: `rate` = "how many units of
 * quoteCurrency for 1 EUR". Converting between two non-EUR currencies always
 * pivots through EUR so we only ever need EUR/GBP and EUR/USD rates.
 */
function getEurRate(quoteCurrency: Currency, asOfDate?: string): number {
  const dateFilter = asOfDate
    ? and(eq(exchangeRates.quoteCurrency, quoteCurrency), lte(exchangeRates.asOfDate, asOfDate))
    : eq(exchangeRates.quoteCurrency, quoteCurrency);

  let row = db
    .select()
    .from(exchangeRates)
    .where(dateFilter)
    .orderBy(desc(exchangeRates.asOfDate))
    .limit(1)
    .get();

  // If we asked for a historical date but nothing was recorded that far back,
  // fall back to the earliest rate we do have rather than failing outright.
  if (!row && asOfDate) {
    row = db
      .select()
      .from(exchangeRates)
      .where(eq(exchangeRates.quoteCurrency, quoteCurrency))
      .orderBy(exchangeRates.asOfDate)
      .limit(1)
      .get();
  }

  if (!row) {
    throw AppError.badRequest(`No exchange rate available for EUR/${quoteCurrency}`);
  }
  return row.rate;
}

/** Converts an amount in minor units (cents) between currencies, pivoting through EUR. */
export function convert(amountCents: number, from: Currency, to: Currency, asOfDate?: string): number {
  if (from === to) {
    return amountCents;
  }
  const amountInEurCents = from === 'EUR' ? amountCents : amountCents / getEurRate(from, asOfDate);
  const result = to === 'EUR' ? amountInEurCents : amountInEurCents * getEurRate(to, asOfDate);
  return Math.round(result);
}
