import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../db/client';
import { exchangeRates } from '../db/schema';
import { convert } from './currency';

describe('convert without any seeded rate', () => {
  beforeAll(() => {
    // Isolate from other test files that share this database.
    db.delete(exchangeRates).run();
  });

  it('throws a descriptive error instead of returning a wrong number', () => {
    expect(() => convert(1000, 'EUR', 'GBP')).toThrowError(/No exchange rate available/);
  });
});
