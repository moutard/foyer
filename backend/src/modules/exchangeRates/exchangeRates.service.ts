import { desc, eq } from 'drizzle-orm';
import type { ExchangeRateDTO } from '@finance/shared';
import { db } from '../../db/client';
import { exchangeRates } from '../../db/schema';
import { markExchangeRatesRefreshed } from '../settings/settings.service';
import { AppError } from '../../utils/AppError';

const QUOTE_CURRENCIES = ['GBP', 'USD'] as const;
const FRANKFURTER_URL = 'https://api.frankfurter.app/latest?from=EUR&to=GBP,USD';

type ExchangeRateRow = typeof exchangeRates.$inferSelect;

function toDTO(row: ExchangeRateRow): ExchangeRateDTO {
  return {
    id: row.id,
    baseCurrency: row.baseCurrency,
    quoteCurrency: row.quoteCurrency,
    rate: row.rate,
    asOfDate: row.asOfDate,
    source: row.source,
    fetchedAt: row.fetchedAt.toISOString(),
  };
}

export function listExchangeRates(): ExchangeRateDTO[] {
  return db.select().from(exchangeRates).orderBy(desc(exchangeRates.asOfDate)).all().map(toDTO);
}

interface FrankfurterResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

/** Fetches the latest EUR-based rates from Frankfurter.app (ECB data, no API key) and stores them. */
export async function refreshExchangeRates(): Promise<ExchangeRateDTO[]> {
  let payload: FrankfurterResponse;
  try {
    const response = await fetch(FRANKFURTER_URL);
    if (!response.ok) {
      throw new Error(`Frankfurter responded with ${response.status}`);
    }
    payload = (await response.json()) as FrankfurterResponse;
  } catch (err) {
    throw AppError.badRequest('Failed to fetch exchange rates from Frankfurter.app', {
      cause: err instanceof Error ? err.message : String(err),
    });
  }

  const updated: ExchangeRateDTO[] = [];
  for (const quoteCurrency of QUOTE_CURRENCIES) {
    const rate = payload.rates[quoteCurrency];
    if (rate == null) {
      continue;
    }
    const existing = db
      .select()
      .from(exchangeRates)
      .where(eq(exchangeRates.quoteCurrency, quoteCurrency))
      .orderBy(desc(exchangeRates.asOfDate))
      .limit(1)
      .get();

    let row: ExchangeRateRow;
    if (existing && existing.asOfDate === payload.date) {
      row = db
        .update(exchangeRates)
        .set({ rate, source: 'frankfurter.app', fetchedAt: new Date() })
        .where(eq(exchangeRates.id, existing.id))
        .returning()
        .get();
    } else {
      row = db
        .insert(exchangeRates)
        .values({
          baseCurrency: 'EUR',
          quoteCurrency,
          rate,
          asOfDate: payload.date,
          source: 'frankfurter.app',
        })
        .returning()
        .get();
    }
    updated.push(toDTO(row));
  }

  markExchangeRatesRefreshed();
  return updated;
}
