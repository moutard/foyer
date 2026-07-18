import type {
  BuyHomePayload,
  OneTimeCashflowPayload,
  ProjectionDTO,
  ProjectionLineItemDTO,
  ProjectionSummaryDTO,
  ProjectionYearDTO,
  ScenarioAssumptionsDTO,
  ScenarioBalanceDTO,
  ScenarioEventDTO,
  ScenarioMemberDTO,
  SpendingChangePayload,
  StopWorkingPayload,
} from '@finance/shared';

export interface ProjectionInput {
  scenarioId: number;
  assumptions: ScenarioAssumptionsDTO;
  members: ScenarioMemberDTO[];
  balances: ScenarioBalanceDTO[];
  events: ScenarioEventDTO[];
  seededAnnualSpendingCents: number;
  /** As-of date for age calculations (defaults to today). */
  asOf?: Date;
}

function ageOnDate(dateOfBirth: string | null, asOf: Date): number | null {
  if (!dateOfBirth) {
    return null;
  }
  const dob = new Date(dateOfBirth);
  let age = asOf.getFullYear() - dob.getFullYear();
  const monthDiff = asOf.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && asOf.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

function applyBps(amount: number, bps: number): number {
  return Math.round(amount * (bps / 10000));
}

function grow(amount: number, returnBps: number): number {
  return amount + applyBps(amount, returnBps);
}

interface MortgageState {
  name: string;
  balanceCents: number;
  interestRateBps: number;
  termMonthsRemaining: number;
  monthlyPaymentCents: number;
}

function computeMonthlyPayment(principal: number, annualRateBps: number, termMonths: number): number {
  if (termMonths <= 0) {
    return 0;
  }
  const monthlyRate = annualRateBps / 10000 / 12;
  if (monthlyRate === 0) {
    return Math.round(principal / termMonths);
  }
  return Math.round((principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -termMonths)));
}

function advanceMortgageOneYear(mortgage: MortgageState): {
  interestPaid: number;
  principalPaid: number;
  payments: number;
} {
  let interestPaid = 0;
  let principalPaid = 0;
  let payments = 0;
  const monthlyRate = mortgage.interestRateBps / 10000 / 12;
  const months = Math.min(12, mortgage.termMonthsRemaining);

  for (let m = 0; m < months; m += 1) {
    if (mortgage.balanceCents <= 0) {
      break;
    }
    const interest = Math.round(mortgage.balanceCents * monthlyRate);
    const capital = Math.min(mortgage.monthlyPaymentCents - interest, mortgage.balanceCents);
    const payment = interest + capital;
    mortgage.balanceCents = Math.max(0, mortgage.balanceCents - capital);
    mortgage.termMonthsRemaining = Math.max(0, mortgage.termMonthsRemaining - 1);
    interestPaid += interest;
    principalPaid += capital;
    payments += payment;
  }

  return { interestPaid, principalPaid, payments };
}

function sumBalancesAnyCurrency(
  balances: ScenarioBalanceDTO[],
  kind: ScenarioBalanceDTO['kind'],
): number {
  // MVP: amounts are expected in display currency after seeding conversion.
  return balances.filter((b) => b.kind === kind).reduce((sum, b) => sum + b.amountCents, 0);
}

function referenceAge(members: ScenarioMemberDTO[], asOf: Date): number {
  const ages = members
    .map((m) => ageOnDate(m.dateOfBirth, asOf))
    .filter((a): a is number => a != null && a >= 18);
  if (ages.length === 0) {
    return 35;
  }
  return Math.max(...ages);
}

/**
 * Deterministic annual household projection with explainable line items.
 */
export function runProjection(input: ProjectionInput): ProjectionDTO {
  const asOf = input.asOf ?? new Date();
  const startYear = asOf.getFullYear();
  const currency = input.assumptions.displayCurrency;
  const a = input.assumptions;

  let cash = sumBalancesAnyCurrency(input.balances, 'cash');
  let investments = sumBalancesAnyCurrency(input.balances, 'investments');
  let realEstate = sumBalancesAnyCurrency(input.balances, 'real_estate');
  let pension = sumBalancesAnyCurrency(input.balances, 'pension');
  let otherAssets = sumBalancesAnyCurrency(input.balances, 'other_asset');

  const mortgages: MortgageState[] = input.balances
    .filter((b) => b.kind === 'mortgage')
    .map((b) => {
      const meta = (b.metadata ?? {}) as {
        interestRateBps?: number;
        termMonths?: number;
        originalAmountCents?: number;
      };
      const interestRateBps = meta.interestRateBps ?? 0;
      const termMonths = meta.termMonths ?? 0;
      const principal = meta.originalAmountCents ?? b.amountCents;
      return {
        name: b.name,
        balanceCents: b.amountCents,
        interestRateBps,
        termMonthsRemaining: termMonths,
        monthlyPaymentCents: computeMonthlyPayment(principal, interestRateBps, termMonths),
      };
    });

  const baseAge = referenceAge(input.members, asOf);
  const endAge = a.projectionEndAge;
  const yearsToProject = Math.max(0, endAge - baseAge);

  let annualSpending =
    a.annualSpendingCents != null ? a.annualSpendingCents : input.seededAnnualSpendingCents;

  // Track which members have stopped working (by scenario member id).
  const stoppedWorking = new Set<number>();
  let retired = false;
  let totalInterestPaidReal = 0;
  let totalInterestPaidNominal = 0;
  let minCashReal = cash;
  let minCashNominal = cash;
  let ranOutOfLiquidAssets = false;
  let firstInsolvencyYear: number | null = null;

  let netWorthAtRetirementCents: number | null = null;
  let netWorthAtRetirementNominalCents: number | null = null;
  let retirementYear: number | null = null;
  let liquidAssetsAfterHomePurchaseCents: number | null = null;
  let liquidAssetsAfterHomePurchaseNominalCents: number | null = null;
  let homePurchaseYear: number | null = null;
  let endMortgageNominal = 0;
  let endPortfolioNominal = 0;

  const eventsByYear = new Map<number, ScenarioEventDTO[]>();
  for (const event of input.events) {
    const list = eventsByYear.get(event.year) ?? [];
    list.push(event);
    eventsByYear.set(event.year, list);
  }

  const years: ProjectionYearDTO[] = [];

  for (let offset = 0; offset <= yearsToProject; offset += 1) {
    const year = startYear + offset;
    const age = baseAge + offset;
    const lineItems: ProjectionLineItemDTO[] = [];
    // Deflate nominal stocks into today's euros so higher inflation doesn't
    // look "richer" on charts (real estate tracking CPI would otherwise inflate NW).
    const inflationFactor = Math.pow(1 + a.inflationBps / 10000, offset);
    const toReal = (nominal: number) => Math.round(nominal / inflationFactor);

    // --- Retirement trigger by age ---
    if (!retired && age >= a.retirementAge) {
      retired = true;
      if (retirementYear == null) {
        retirementYear = year;
      }
      if (a.retirementSpendingCents != null) {
        annualSpending = a.retirementSpendingCents;
      }
      lineItems.push({ kind: 'event', label: 'Départ à la retraite', amountCents: 0 });
    }

    // --- Events for this year ---
    for (const event of eventsByYear.get(year) ?? []) {
      if (event.type === 'retire') {
        retired = true;
        retirementYear = year;
        if (a.retirementSpendingCents != null) {
          annualSpending = a.retirementSpendingCents;
        }
        lineItems.push({
          kind: 'event',
          label: event.label ?? 'Départ à la retraite',
          amountCents: 0,
        });
      } else if (event.type === 'stop_working') {
        const payload = event.payload as StopWorkingPayload;
        if (payload.scenarioMemberId != null) {
          stoppedWorking.add(payload.scenarioMemberId);
        } else {
          for (const m of input.members) {
            stoppedWorking.add(m.id);
          }
        }
        lineItems.push({
          kind: 'event',
          label: event.label ?? "Arrêt d'activité",
          amountCents: 0,
        });
      } else if (event.type === 'spending_change') {
        const payload = event.payload as SpendingChangePayload;
        if (payload.annualSpendingCents != null) {
          annualSpending = payload.annualSpendingCents;
        } else if (payload.changeBps != null) {
          annualSpending = annualSpending + applyBps(annualSpending, payload.changeBps);
        }
        lineItems.push({
          kind: 'event',
          label: event.label ?? 'Changement de dépenses',
          amountCents: 0,
        });
      } else if (event.type === 'one_time_income') {
        const payload = event.payload as OneTimeCashflowPayload;
        const amount = payload.amountCents ?? 0;
        if (payload.source === 'investments') {
          investments += amount;
        } else {
          cash += amount;
        }
        lineItems.push({
          kind: 'event',
          label: event.label ?? 'Revenu ponctuel',
          amountCents: amount,
        });
      } else if (event.type === 'one_time_expense') {
        const payload = event.payload as OneTimeCashflowPayload;
        const amount = payload.amountCents ?? 0;
        const fromInvestments = payload.source === 'investments';
        if (fromInvestments) {
          const taken = Math.min(investments, amount);
          investments -= taken;
          const rest = amount - taken;
          cash -= rest;
        } else {
          const taken = Math.min(cash, amount);
          cash -= taken;
          const rest = amount - taken;
          investments -= rest;
        }
        lineItems.push({
          kind: 'event',
          label: event.label ?? 'Dépense ponctuelle',
          amountCents: -amount,
        });
      } else if (event.type === 'buy_home') {
        const payload = event.payload as BuyHomePayload;
        // Purchase price is entered in today's euros; inflate to the purchase year.
        const priceToday = payload.purchasePriceCents ?? 0;
        const price = Math.round(priceToday * inflationFactor);
        const depositBps = payload.depositPctBps ?? 2000;
        const deposit = Math.round((price * depositBps) / 10000);
        const loan = price - deposit;

        // Pay deposit from liquid assets (cash first, then investments).
        let remaining = deposit;
        const fromCash = Math.min(cash, remaining);
        cash -= fromCash;
        remaining -= fromCash;
        investments -= remaining;

        realEstate += price;
        if (loan > 0) {
          const termMonths = payload.termMonths ?? 300;
          mortgages.push({
            name: payload.name ?? event.label ?? 'Nouveau crédit immobilier',
            balanceCents: loan,
            interestRateBps: payload.interestRateBps ?? 350,
            termMonthsRemaining: termMonths,
            monthlyPaymentCents: computeMonthlyPayment(loan, payload.interestRateBps ?? 350, termMonths),
          });
        }

        homePurchaseYear = year;
        liquidAssetsAfterHomePurchaseNominalCents = cash + investments;
        liquidAssetsAfterHomePurchaseCents = toReal(cash + investments);
        lineItems.push({
          kind: 'event',
          label: event.label ?? `Achat immobilier (${Math.round(depositBps / 100)}% apport)`,
          amountCents: -deposit,
        });
      }
    }

    // --- Income (salaries) ---
    let incomeCents = 0;
    if (!retired) {
      for (const member of input.members) {
        if (stoppedWorking.has(member.id)) {
          continue;
        }
        if (member.annualSalaryCents == null) {
          continue;
        }
        // Salary already converted to display currency at seed time when possible;
        // if salaryCurrency differs we still use the cents as-is in MVP snapshot.
        const grown = Math.round(
          member.annualSalaryCents * Math.pow(1 + a.salaryGrowthBps / 10000, offset),
        );
        incomeCents += grown;
        lineItems.push({
          kind: 'salary',
          label: `Salaire — ${member.firstName}`,
          amountCents: grown,
        });
      }
    }

    // --- Spending (inflated from current annual spending level) ---
    // annualSpending is the "real" level set by baseline/events; inflate for this year offset
    // from when it was last set is approximated by applying inflation from start.
    const spendingThisYear = Math.round(annualSpending * Math.pow(1 + a.inflationBps / 10000, offset));
    cash += incomeCents;
    cash -= spendingThisYear;
    lineItems.push({
      kind: 'spending',
      label: 'Dépenses du foyer',
      amountCents: -spendingThisYear,
    });

    // --- Investment contribution ---
    if (!retired && a.annualInvestmentContributionCents > 0) {
      const contribution = a.annualInvestmentContributionCents;
      const fromCash = Math.min(Math.max(cash, 0), contribution);
      cash -= fromCash;
      investments += fromCash;
      // If not enough cash, still record intended contribution from available cash only.
      if (fromCash > 0) {
        lineItems.push({
          kind: 'investment_contribution',
          label: 'Versement investissement',
          amountCents: -fromCash,
        });
      }
    }

    // --- Mortgage payments ---
    for (const mortgage of mortgages) {
      if (mortgage.balanceCents <= 0) {
        continue;
      }
      const { interestPaid, payments } = advanceMortgageOneYear(mortgage);
      totalInterestPaidNominal += interestPaid;
      totalInterestPaidReal += toReal(interestPaid);
      cash -= payments;
      lineItems.push({
        kind: 'mortgage_payment',
        label: `Mensualités — ${mortgage.name}`,
        amountCents: -payments,
      });
      if (interestPaid > 0) {
        lineItems.push({
          kind: 'mortgage_interest',
          label: `Intérêts — ${mortgage.name}`,
          amountCents: -interestPaid,
        });
      }
    }

    // --- Asset growth (end of year, nominal) ---
    const cashBeforeGrowth = cash;
    const invBeforeGrowth = investments;
    cash = grow(Math.max(cash, 0), a.cashReturnBps) + Math.min(cash, 0);
    // Negative cash (overdraft) doesn't earn returns; keep the negative.
    if (cashBeforeGrowth > 0) {
      const cashGrowth = cash - cashBeforeGrowth;
      if (cashGrowth !== 0) {
        lineItems.push({ kind: 'cash_growth', label: 'Rendement cash', amountCents: cashGrowth });
      }
    }
    investments = grow(Math.max(investments, 0), a.investmentReturnBps);
    if (invBeforeGrowth > 0) {
      const invGrowth = investments - invBeforeGrowth;
      if (invGrowth !== 0) {
        lineItems.push({
          kind: 'investment_growth',
          label: 'Rendement investissements',
          amountCents: invGrowth,
        });
      }
    }
    // Real estate tracks CPI in nominal terms (≈ flat in today's euros once deflated).
    const reBefore = realEstate;
    realEstate = grow(realEstate, a.inflationBps);
    if (realEstate !== reBefore) {
      lineItems.push({
        kind: 'real_estate_growth',
        label: 'Revalorisation immobilier',
        amountCents: realEstate - reBefore,
      });
    }

    const mortgageBalanceNominal = mortgages.reduce((sum, m) => sum + m.balanceCents, 0);
    const liquidNominal = cash + investments;
    const netWorthNominal =
      cash + investments + realEstate + pension + otherAssets - mortgageBalanceNominal;

    const cashReal = toReal(cash);
    const investmentsReal = toReal(investments);
    const realEstateReal = toReal(realEstate);
    const pensionReal = toReal(pension);
    const otherReal = toReal(otherAssets);
    const mortgageReal = toReal(mortgageBalanceNominal);
    const liquidReal = cashReal + investmentsReal;
    const netWorthReal = toReal(netWorthNominal);

    if (cashReal < minCashReal) {
      minCashReal = cashReal;
    }
    if (cash < minCashNominal) {
      minCashNominal = cash;
    }
    if (liquidNominal < 0 && !ranOutOfLiquidAssets) {
      ranOutOfLiquidAssets = true;
      firstInsolvencyYear = year;
    }

    if (retired && netWorthAtRetirementCents == null) {
      netWorthAtRetirementCents = netWorthReal;
      netWorthAtRetirementNominalCents = netWorthNominal;
    }

    endMortgageNominal = mortgageBalanceNominal;
    endPortfolioNominal = cash + investments;

    years.push({
      year,
      age,
      cashCents: cashReal,
      investmentsCents: investmentsReal,
      realEstateCents: realEstateReal,
      pensionCents: pensionReal,
      otherAssetsCents: otherReal,
      mortgageBalanceCents: mortgageReal,
      liquidAssetsCents: liquidReal,
      netWorthCents: netWorthReal,
      netWorthNominalCents: netWorthNominal,
      incomeCents,
      spendingCents: spendingThisYear,
      lineItems,
    });
  }

  const last = years[years.length - 1];
  const summary: ProjectionSummaryDTO = {
    retirementYear,
    homePurchaseYear,
    ranOutOfLiquidAssets,
    firstInsolvencyYear,
    netWorthAtRetirementCents,
    liquidAssetsAfterHomePurchaseCents,
    mortgageBalanceAtEndCents: last?.mortgageBalanceCents ?? 0,
    portfolioAtEndCents: (last?.cashCents ?? 0) + (last?.investmentsCents ?? 0),
    netWorthAtEndCents: last?.netWorthCents ?? 0,
    totalInterestPaidCents: totalInterestPaidReal,
    minCashCents: minCashReal,
    netWorthAtRetirementNominalCents,
    liquidAssetsAfterHomePurchaseNominalCents,
    mortgageBalanceAtEndNominalCents: endMortgageNominal,
    portfolioAtEndNominalCents: endPortfolioNominal,
    netWorthAtEndNominalCents: last?.netWorthNominalCents ?? 0,
    totalInterestPaidNominalCents: totalInterestPaidNominal,
    minCashNominalCents: minCashNominal,
  };

  return {
    scenarioId: input.scenarioId,
    currency,
    years,
    summary,
  };
}
