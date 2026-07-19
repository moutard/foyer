import { describe, expect, it } from 'vitest';
import { extractMerchantKey, normalizeMatchKey } from './budget-category-learning';

describe('extractMerchantKey', () => {
  it('picks merchant from piped card labels', () => {
    expect(extractMerchantKey('CARTE | CARREFOUR | CITY | 2 | CB*6152')).toBe('carrefour');
    expect(extractMerchantKey('CARTE | BOULANGERIE | BUL | 4 | CB*6152')).toBe('boulangerie');
    expect(extractMerchantKey('CARTE | MONOPRIX | 4 | CB*7808')).toBe('monoprix');
  });

  it('skips payment-type prefixes', () => {
    expect(extractMerchantKey('PAIEMENT | SNCF | PARIS')).toBe('sncf');
  });

  it('normalizes accents and noise', () => {
    expect(normalizeMatchKey('Prélèvement 01/02/2026 EDF')).toContain('prelevement');
    expect(extractMerchantKey('Prélèvement | EDF | Client')).toBe('edf');
  });
});
