import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../db/client';
import { exchangeRates } from '../db/schema';
import { convert } from './currency';

beforeAll(() => {
  // Isolate from other test files that share this database.
  db.delete(exchangeRates).run();
  db.insert(exchangeRates)
    .values([
      { baseCurrency: 'EUR', quoteCurrency: 'GBP', rate: 0.85, asOfDate: '2026-01-01', source: 'seed' },
      { baseCurrency: 'EUR', quoteCurrency: 'USD', rate: 1.08, asOfDate: '2026-01-01', source: 'seed' },
    ])
    .run();
});

describe('convert', () => {
  it('is a no-op when currencies match', () => {
    expect(convert(1000, 'EUR', 'EUR')).toBe(1000);
    expect(convert(1000, 'GBP', 'GBP')).toBe(1000);
  });

  it('converts EUR to a quote currency by multiplying by the rate', () => {
    expect(convert(1000, 'EUR', 'GBP')).toBe(850);
  });

  it('converts a quote currency back to EUR by dividing by the rate', () => {
    expect(convert(850, 'GBP', 'EUR')).toBe(1000);
  });

  it('pivots between two non-EUR currencies through EUR', () => {
    // 1000 GBP -> EUR (1000/0.85) -> USD (*1.08)
    const expected = Math.round((1000 / 0.85) * 1.08);
    expect(convert(1000, 'GBP', 'USD')).toBe(expected);
  });

});
