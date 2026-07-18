import { describe, expect, it } from 'vitest';
import type { ScenarioAssumptionsDTO, ScenarioBalanceDTO, ScenarioMemberDTO } from '@finance/shared';
import { runProjection } from './projection.engine';

const baseAssumptions: ScenarioAssumptionsDTO = {
  inflationBps: 200,
  salaryGrowthBps: 200,
  investmentReturnBps: 700,
  cashReturnBps: 200,
  annualInvestmentContributionCents: 0,
  retirementAge: 65,
  retirementSpendingCents: 4000000,
  projectionEndAge: 70,
  annualSpendingCents: null,
  displayCurrency: 'EUR',
};

const members: ScenarioMemberDTO[] = [
  {
    id: 1,
    familyMemberId: 1,
    firstName: 'Alex',
    lastName: 'Martin',
    dateOfBirth: '1985-06-15',
    annualSalaryCents: 8000000,
    salaryCurrency: 'EUR',
  },
];

function balances(cash: number, investments: number): ScenarioBalanceDTO[] {
  return [
    { id: 1, kind: 'cash', name: 'Cash', amountCents: cash, currency: 'EUR', metadata: null },
    {
      id: 2,
      kind: 'investments',
      name: 'Investissements',
      amountCents: investments,
      currency: 'EUR',
      metadata: null,
    },
  ];
}

describe('runProjection', () => {
  it('grows investments and tracks net worth', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: baseAssumptions,
      members,
      balances: balances(1000000, 10000000),
      events: [],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    });

    expect(result.years.length).toBeGreaterThan(1);
    const first = result.years[0]!;
    const last = result.years[result.years.length - 1]!;
    expect(last.investmentsCents).toBeGreaterThan(first.investmentsCents);
    expect(result.summary.netWorthAtEndCents).toBe(last.netWorthCents);
    expect(result.summary.netWorthAtEndNominalCents).toBe(last.netWorthNominalCents);
    expect(result.summary.netWorthAtEndNominalCents).toBeGreaterThanOrEqual(
      result.summary.netWorthAtEndCents,
    );
  });

  it('applies buy_home deposit and creates a mortgage', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: baseAssumptions,
      members,
      balances: balances(20000000, 30000000),
      events: [
        {
          id: 1,
          type: 'buy_home',
          year: 2027,
          label: 'Achat maison',
          payload: {
            purchasePriceCents: 50000000,
            depositPctBps: 3000,
            interestRateBps: 350,
            termMonths: 300,
          },
        },
      ],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    });

    expect(result.summary.homePurchaseYear).toBe(2027);
    expect(result.summary.liquidAssetsAfterHomePurchaseCents).not.toBeNull();
    const homeYear = result.years.find((y) => y.year === 2027)!;
    // Price is entered in today's euros; after deflation, RE ≈ purchase price today.
    expect(homeYear.realEstateCents).toBeGreaterThan(48000000);
    expect(homeYear.realEstateCents).toBeLessThan(52000000);
    expect(homeYear.mortgageBalanceCents).toBeGreaterThan(0);
    expect(homeYear.lineItems.some((l) => l.kind === 'event' && l.amountCents < 0)).toBe(true);
  });

  it('higher inflation reduces real net worth at the end', () => {
    const shared = {
      scenarioId: 1,
      members,
      balances: [
        ...balances(5000000, 20000000),
        {
          id: 3,
          kind: 'real_estate' as const,
          name: 'Maison',
          amountCents: 40000000,
          currency: 'EUR' as const,
          metadata: null,
        },
      ],
      events: [],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    };

    const low = runProjection({
      ...shared,
      assumptions: { ...baseAssumptions, inflationBps: 200, projectionEndAge: 55 },
    });
    const high = runProjection({
      ...shared,
      assumptions: { ...baseAssumptions, inflationBps: 500, projectionEndAge: 55 },
    });

    expect(high.summary.netWorthAtEndCents).toBeLessThan(low.summary.netWorthAtEndCents);
  });

  it('flags insolvency when liquid assets go negative', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: {
        ...baseAssumptions,
        annualInvestmentContributionCents: 0,
        retirementAge: 90,
        projectionEndAge: 45,
      },
      members: [
        {
          ...members[0]!,
          annualSalaryCents: 0,
        },
      ],
      balances: balances(100000, 0),
      events: [],
      seededAnnualSpendingCents: 5000000,
      asOf: new Date('2026-01-01'),
    });

    expect(result.summary.ranOutOfLiquidAssets).toBe(true);
    expect(result.summary.firstInsolvencyYear).not.toBeNull();
  });

  it('stops salaries after retirement age', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: {
        ...baseAssumptions,
        retirementAge: 42,
        projectionEndAge: 45,
        retirementSpendingCents: 2000000,
      },
      members,
      balances: balances(5000000, 10000000),
      events: [],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    });

    // Member born 1985 → age 40 in 2026; retires at 42 → year 2028
    const before = result.years.find((y) => y.age === 41)!;
    const after = result.years.find((y) => y.age === 42)!;
    expect(before.incomeCents).toBeGreaterThan(0);
    expect(after.incomeCents).toBe(0);
    expect(result.summary.retirementYear).toBe(after.year);
  });
});
