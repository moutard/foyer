import { describe, expect, it } from 'vitest';
import { computeAmortization } from './amortization';

describe('computeAmortization', () => {
  it('returns null when required fields are missing', () => {
    expect(
      computeAmortization({
        currency: 'EUR',
        originalAmountCents: null,
        interestRateBps: 300,
        termMonths: 240,
        startDate: '2020-01-01',
        currentBalanceCents: 100000,
      }),
    ).toBeNull();
  });

  it('computes the monthly payment with the annuity formula', () => {
    const result = computeAmortization({
      currency: 'EUR',
      originalAmountCents: 20000000, // 200 000 €
      interestRateBps: 300, // 3%
      termMonths: 240, // 20 years
      startDate: '2020-01-01',
      currentBalanceCents: 15000000,
    });
    // Standard result for 200k @ 3% over 240 months ≈ 1109.20 €/month.
    expect(result).not.toBeNull();
    expect(result!.monthlyPaymentCents).toBeGreaterThan(110800);
    expect(result!.monthlyPaymentCents).toBeLessThan(111100);
  });

  it('handles a 0% loan as straight-line repayment', () => {
    const result = computeAmortization({
      currency: 'EUR',
      originalAmountCents: 12000000,
      interestRateBps: 0,
      termMonths: 120,
      startDate: '2020-01-01',
      currentBalanceCents: 6000000,
    });
    expect(result!.monthlyPaymentCents).toBe(100000);
    expect(result!.totalInterestCents).toBe(0);
  });

  it('produces a schedule that starts at the principal and ends at zero', () => {
    const result = computeAmortization({
      currency: 'EUR',
      originalAmountCents: 20000000,
      interestRateBps: 300,
      termMonths: 240,
      startDate: '2020-01-01',
      currentBalanceCents: 15000000,
    });
    expect(result!.schedule).toHaveLength(241);
    expect(result!.schedule[0]!.outstandingCapitalCents).toBe(20000000);
    expect(result!.schedule.at(-1)!.outstandingCapitalCents).toBe(0);
  });

  it('derives repaid percentage from the actual current balance', () => {
    const result = computeAmortization({
      currency: 'EUR',
      originalAmountCents: 10000000,
      interestRateBps: 200,
      termMonths: 120,
      startDate: '2022-01-01',
      currentBalanceCents: 7500000,
    });
    expect(result!.reimbursedCapitalCents).toBe(2500000);
    expect(result!.repaidPct).toBeCloseTo(0.25, 5);
  });
});
