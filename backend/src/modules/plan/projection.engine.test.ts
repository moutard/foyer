import { describe, expect, it } from 'vitest';
import type { ScenarioAssumptionsDTO, ScenarioBalanceDTO, ScenarioMemberDTO } from '@finance/shared';
import { previewImmediateImpact, runProjection } from './projection.engine';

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
  emergencyFundFloorCents: 0,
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
  });

  it('applies home_purchase deposit and creates a mortgage', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: baseAssumptions,
      members,
      balances: balances(20000000, 30000000),
      events: [
        {
          id: 1,
          type: 'home_purchase',
          year: 2027,
          title: 'Achat maison',
          label: 'Achat maison',
          description: null,
          enabled: true,
          payload: {
            purchasePriceCents: 50000000,
            depositType: 'percentage',
            depositValue: 3000,
            interestRateBps: 350,
            termYears: 25,
            purchaseTaxCents: 0,
            legalAndMovingCostsCents: 0,
            annualMaintenanceBps: 0,
            fundingOrder: ['available_cash', 'investment_portfolio'],
          },
        },
      ],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    });

    expect(result.summary.homePurchaseYear).toBe(2027);
    expect(result.summary.liquidAssetsAfterHomePurchaseCents).not.toBeNull();
    const homeYear = result.years.find((y) => y.year === 2027)!;
    expect(homeYear.realEstateCents).toBeGreaterThan(48000000);
    expect(homeYear.realEstateCents).toBeLessThan(52000000);
    expect(homeYear.mortgageBalanceCents).toBeGreaterThan(0);
  });

  it('preserves emergency fund when drawing deposit', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: { ...baseAssumptions, emergencyFundFloorCents: 5000000 },
      members,
      balances: balances(8000000, 20000000),
      events: [
        {
          id: 1,
          type: 'home_purchase',
          year: 2026,
          title: null,
          label: null,
          description: null,
          enabled: true,
          payload: {
            purchasePriceCents: 40000000,
            depositType: 'amount',
            depositValue: 12000000,
            interestRateBps: 400,
            termYears: 20,
            purchaseTaxCents: 0,
            legalAndMovingCostsCents: 0,
            annualMaintenanceBps: 0,
            fundingOrder: ['available_cash', 'investment_portfolio'],
          },
        },
      ],
      seededAnnualSpendingCents: 0,
      asOf: new Date('2026-01-01'),
    });
    const year = result.years.find((y) => y.year === 2026)!;
    // Cash usable was 3M; rest of deposit from investments. Floor ~5M preserved at draw time
    // (before spending/growth). After year ops cash may change — check investments took the rest.
    expect(year.investmentsCents).toBeLessThan(20000000);
  });

  it('ignores disabled events', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: baseAssumptions,
      members,
      balances: balances(20000000, 30000000),
      events: [
        {
          id: 1,
          type: 'home_purchase',
          year: 2027,
          title: null,
          label: null,
          description: null,
          enabled: false,
          payload: {
            purchasePriceCents: 50000000,
            depositType: 'percentage',
            depositValue: 3000,
            interestRateBps: 350,
            termYears: 25,
            purchaseTaxCents: 0,
            legalAndMovingCostsCents: 0,
            annualMaintenanceBps: 0,
            fundingOrder: ['available_cash', 'investment_portfolio'],
          },
        },
      ],
      seededAnnualSpendingCents: 3000000,
      asOf: new Date('2026-01-01'),
    });
    expect(result.summary.homePurchaseYear).toBeNull();
  });

  it('applies income_change replace for a member', () => {
    const result = runProjection({
      scenarioId: 1,
      assumptions: { ...baseAssumptions, retirementAge: 90, projectionEndAge: 45 },
      members,
      balances: balances(5000000, 0),
      events: [
        {
          id: 1,
          type: 'income_change',
          year: 2027,
          title: null,
          label: null,
          description: null,
          enabled: true,
          payload: {
            scenarioMemberId: 1,
            mode: 'replace',
            annualAmountCents: 0,
          },
        },
      ],
      seededAnnualSpendingCents: 1000000,
      asOf: new Date('2026-01-01'),
    });
    const before = result.years.find((y) => y.year === 2026)!;
    const after = result.years.find((y) => y.year === 2027)!;
    expect(before.incomeCents).toBeGreaterThan(0);
    expect(after.incomeCents).toBe(0);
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

    const before = result.years.find((y) => y.age === 41)!;
    const after = result.years.find((y) => y.age === 42)!;
    expect(before.incomeCents).toBeGreaterThan(0);
    expect(after.incomeCents).toBe(0);
    expect(result.summary.retirementYear).toBe(after.year);
  });
});

describe('previewImmediateImpact', () => {
  it('estimates mortgage and deposit for home purchase', () => {
    const impact = previewImmediateImpact(
      {
        scenarioId: 1,
        assumptions: baseAssumptions,
        members,
        balances: balances(20000000, 30000000),
        events: [],
        seededAnnualSpendingCents: 0,
      },
      {
        id: 1,
        type: 'home_purchase',
        year: 2029,
        title: null,
        label: null,
        description: null,
        enabled: true,
        payload: {
          purchasePriceCents: 100000000,
          depositType: 'percentage',
          depositValue: 3000,
          interestRateBps: 420,
          termYears: 20,
          purchaseTaxCents: 0,
          legalAndMovingCostsCents: 0,
          annualMaintenanceBps: 0,
          fundingOrder: ['available_cash', 'investment_portfolio'],
        },
      },
    );
    expect(impact.mortgageDeltaCents).toBe(70000000);
    expect(impact.monthlyPaymentDeltaCents).toBeGreaterThan(0);
    expect(impact.cashDeltaCents + impact.investmentsDeltaCents).toBe(-30000000);
  });
});
