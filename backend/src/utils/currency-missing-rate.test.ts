import { describe, expect, it } from 'vitest';
import { convert } from './currency';

describe('convert without any seeded rate', () => {
  it('throws a descriptive error instead of returning a wrong number', () => {
    expect(() => convert(1000, 'EUR', 'GBP')).toThrowError(/No exchange rate available/);
  });
});
