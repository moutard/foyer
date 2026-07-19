import { describe, expect, it } from 'vitest';
import { parseAmountToCents } from './budget-import.amount';

describe('parseAmountToCents', () => {
  it('prefers amountCents in centimes', () => {
    expect(parseAmountToCents({ amountCents: 236 })).toBe(236);
    expect(parseAmountToCents({ amountCents: '236' })).toBe(236);
  });

  it('parses French decimal euros', () => {
    expect(parseAmountToCents({ amountEur: '2,36' })).toBe(236);
    expect(parseAmountToCents({ amountEur: '1 234,56' })).toBe(123456);
  });

  it('parses English decimal euros', () => {
    expect(parseAmountToCents({ amountEur: '2.36' })).toBe(236);
    expect(parseAmountToCents({ amountEur: 2.36 })).toBe(236);
  });

  it('treats integer amountEur as whole euros', () => {
    expect(parseAmountToCents({ amountEur: 51 })).toBe(5100);
    expect(parseAmountToCents({ amountEur: 634 })).toBe(63400);
  });

  it('does not double-convert when amountCents matches euros', () => {
    expect(parseAmountToCents({ amountCents: 236, amountEur: 2.36 })).toBe(236);
  });
});
