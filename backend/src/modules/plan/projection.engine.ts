import type {
  EventImpactPreviewDTO,
  FundingSource,
  HomePurchasePayload,
  IncomeChangePayload,
  InvestmentContributionChangePayload,
  OneTimeCashflowPayload,
  ProjectionDTO,
  ProjectionLineItemDTO,
  ProjectionSummaryDTO,
  ProjectionYearDTO,
  RetirementPayload,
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

function normalizeHomePayload(raw: Record<string, unknown>): HomePurchasePayload {
  const depositType =
    raw.depositType === 'amount' || raw.depositType === 'percentage'
      ? raw.depositType
      : 'percentage';
  const depositValue =
    typeof raw.depositValue === 'number'
      ? raw.depositValue
      : typeof raw.depositPctBps === 'number'
        ? raw.depositPctBps
        : 3000;
  const termYears =
    typeof raw.termYears === 'number'
      ? raw.termYears
      : typeof raw.termMonths === 'number'
        ? Math.round(raw.termMonths / 12)
        : 25;
  const fundingOrder = Array.isArray(raw.fundingOrder)
    ? (raw.fundingOrder as FundingSource[])
    : (['available_cash', 'investment_portfolio'] as FundingSource[]);

  return {
    purchasePriceCents: Number(raw.purchasePriceCents ?? 0),
    depositType,
    depositValue,
    interestRateBps: Number(raw.interestRateBps ?? 350),
    termYears,
    purchaseTaxCents: Number(raw.purchaseTaxCents ?? 0),
    legalAndMovingCostsCents: Number(raw.legalAndMovingCostsCents ?? 0),
    annualMaintenanceBps: Number(raw.annualMaintenanceBps ?? 0),
    fundingOrder,
    allowEmergencyFund: Boolean(raw.allowEmergencyFund),
    name: typeof raw.name === 'string' ? raw.name : undefined,
  };
}

function drawFunds(
  amount: number,
  cash: number,
  investments: number,
  fundingOrder: FundingSource[],
  emergencyFloor: number,
  allowEmergencyFund: boolean,
): { cash: number; investments: number; cashDelta: number; investmentsDelta: number; shortfall: number } {
  let remaining = amount;
  let nextCash = cash;
  let nextInv = investments;
  let cashDelta = 0;
  let investmentsDelta = 0;
  const order =
    fundingOrder.length > 0 ? fundingOrder : (['available_cash', 'investment_portfolio'] as FundingSource[]);

  for (const source of order) {
    if (remaining <= 0) break;
    if (source === 'available_cash') {
      const available = allowEmergencyFund
        ? Math.max(nextCash, 0)
        : Math.max(0, nextCash - emergencyFloor);
      const taken = Math.min(available, remaining);
      nextCash -= taken;
      cashDelta -= taken;
      remaining -= taken;
    } else {
      const taken = Math.min(Math.max(nextInv, 0), remaining);
      nextInv -= taken;
      investmentsDelta -= taken;
      remaining -= taken;
    }
  }

  return {
    cash: nextCash,
    investments: nextInv,
    cashDelta,
    investmentsDelta,
    shortfall: remaining,
  };
}

function computeDepositCents(payload: HomePurchasePayload, price: number): number {
  if (payload.depositType === 'amount') {
    return Math.min(price, Math.max(0, payload.depositValue));
  }
  // percentage: depositValue stored as bps (3000 = 30%)
  return Math.round((price * payload.depositValue) / 10000);
}

/**
 * Immediate cashflow impact of applying a single event against current balances
 * (pre-inflation, at today's euros for home price).
 */
export function previewImmediateImpact(
  input: ProjectionInput,
  event: ScenarioEventDTO,
): EventImpactPreviewDTO {
  let cash = sumBalancesAnyCurrency(input.balances, 'cash');
  let investments = sumBalancesAnyCurrency(input.balances, 'investments');
  const floor = input.assumptions.emergencyFundFloorCents ?? 0;
  const warnings: string[] = [];
  let mortgageDeltaCents = 0;
  let monthlyPaymentDeltaCents = 0;

  const type = event.type;

  if (type === 'home_purchase') {
    const payload = normalizeHomePayload(event.payload as Record<string, unknown>);
    const price = payload.purchasePriceCents;
    const deposit = computeDepositCents(payload, price);
    const costs = payload.purchaseTaxCents + payload.legalAndMovingCostsCents;
    const need = deposit + costs;
    const drawn = drawFunds(
      need,
      cash,
      investments,
      payload.fundingOrder,
      floor,
      Boolean(payload.allowEmergencyFund),
    );
    if (drawn.shortfall > 0) {
      warnings.push('Apport et frais dépassent les liquidités disponibles (hors fonds d’urgence).');
    }
    if (!payload.allowEmergencyFund && cash - Math.abs(drawn.cashDelta) < floor) {
      warnings.push('Le fonds d’urgence est préservé — liquidités utilisables limitées.');
    }
    const loan = Math.max(0, price - deposit);
    mortgageDeltaCents = loan;
    if (loan > 0) {
      monthlyPaymentDeltaCents = computeMonthlyPayment(
        loan,
        payload.interestRateBps,
        payload.termYears * 12,
      );
    }
    return {
      cashDeltaCents: drawn.cashDelta,
      investmentsDeltaCents: drawn.investmentsDelta,
      mortgageDeltaCents,
      monthlyPaymentDeltaCents,
      warnings,
    };
  }

  if (type === 'one_time_income' || type === 'inheritance') {
    const payload = event.payload as OneTimeCashflowPayload;
    const amount = payload.amountCents ?? 0;
    const toInvestments = payload.destination === 'investment' || payload.source === 'investments';
    return {
      cashDeltaCents: toInvestments ? 0 : amount,
      investmentsDeltaCents: toInvestments ? amount : 0,
      mortgageDeltaCents: 0,
      monthlyPaymentDeltaCents: 0,
      warnings,
    };
  }

  if (type === 'one_time_expense') {
    const payload = event.payload as OneTimeCashflowPayload;
    const amount = payload.amountCents ?? 0;
    const order: FundingSource[] =
      payload.source === 'investments'
        ? ['investment_portfolio', 'available_cash']
        : ['available_cash', 'investment_portfolio'];
    const drawn = drawFunds(amount, cash, investments, order, floor, false);
    if (drawn.shortfall > 0) {
      warnings.push('Liquidités insuffisantes pour cette dépense.');
    }
    return {
      cashDeltaCents: drawn.cashDelta,
      investmentsDeltaCents: drawn.investmentsDelta,
      mortgageDeltaCents: 0,
      monthlyPaymentDeltaCents: 0,
      warnings,
    };
  }

  return {
    cashDeltaCents: 0,
    investmentsDeltaCents: 0,
    mortgageDeltaCents: 0,
    monthlyPaymentDeltaCents: 0,
    warnings,
  };
}

/**
 * Deterministic annual household projection with explainable line items.
 */
export function runProjection(input: ProjectionInput): ProjectionDTO {
  const asOf = input.asOf ?? new Date();
  const startYear = asOf.getFullYear();
  const currency = input.assumptions.displayCurrency;
  const a = input.assumptions;
  const emergencyFloor = a.emergencyFundFloorCents ?? 0;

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
  let annualInvestmentContribution = a.annualInvestmentContributionCents;
  let maintenanceSpendingBps = 0;

  // Per-member salary overrides (absolute cents in display currency).
  const salaryOverride = new Map<number, number>();
  const stoppedWorking = new Set<number>();
  let retired = false;
  let retirementIncomeAnnualCents = 0;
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

  const activeEvents = input.events.filter((e) => e.enabled !== false);
  const eventsByYear = new Map<number, ScenarioEventDTO[]>();
  for (const event of activeEvents) {
    const list = eventsByYear.get(event.year) ?? [];
    list.push(event);
    eventsByYear.set(event.year, list);
  }

  const years: ProjectionYearDTO[] = [];

  for (let offset = 0; offset <= yearsToProject; offset += 1) {
    const year = startYear + offset;
    const age = baseAge + offset;
    const lineItems: ProjectionLineItemDTO[] = [];
    const inflationFactor = Math.pow(1 + a.inflationBps / 10000, offset);
    const toReal = (nominal: number) => Math.round(nominal / inflationFactor);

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

    for (const event of eventsByYear.get(year) ?? []) {
      const type = event.type;

      if (type === 'retirement') {
        const payload = event.payload as RetirementPayload;
        retired = true;
        retirementYear = year;
        if (payload.scenarioMemberId != null) {
          stoppedWorking.add(payload.scenarioMemberId);
        } else {
          for (const m of input.members) {
            stoppedWorking.add(m.id);
          }
        }
        if (payload.incomeAfterRetirementAnnualCents != null) {
          retirementIncomeAnnualCents = payload.incomeAfterRetirementAnnualCents;
        }
        if (a.retirementSpendingCents != null) {
          annualSpending = a.retirementSpendingCents;
        }
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Départ à la retraite',
          amountCents: 0,
        });
      } else if (type === 'stop_working') {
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
          label: event.title ?? event.label ?? "Arrêt d'activité",
          amountCents: 0,
        });
      } else if (type === 'income_change') {
        const payload = event.payload as IncomeChangePayload;
        const memberIds =
          payload.scenarioMemberId != null
            ? [payload.scenarioMemberId]
            : input.members.map((m) => m.id);
        for (const memberId of memberIds) {
          const member = input.members.find((m) => m.id === memberId);
          const base =
            salaryOverride.get(memberId) ??
            member?.annualSalaryCents ??
            0;
          let next = base;
          if (payload.mode === 'replace') {
            next = payload.annualAmountCents;
          } else if (payload.mode === 'increase_by') {
            next = base + payload.annualAmountCents;
          } else {
            next = Math.max(0, base - payload.annualAmountCents);
          }
          salaryOverride.set(memberId, next);
          if (next === 0) {
            stoppedWorking.add(memberId);
          } else {
            stoppedWorking.delete(memberId);
          }
        }
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Changement de revenus',
          amountCents: 0,
        });
      } else if (type === 'spending_change') {
        const payload = event.payload as SpendingChangePayload;
        if (payload.endYear != null && year > payload.endYear) {
          // skip expired
        } else if (payload.annualSpendingCents != null) {
          annualSpending = payload.annualSpendingCents;
        } else if (payload.annualAmountCents != null) {
          const mode = payload.mode ?? 'replace';
          if (mode === 'replace') {
            annualSpending = payload.annualAmountCents;
          } else if (mode === 'increase_by') {
            annualSpending += payload.annualAmountCents;
          } else {
            annualSpending = Math.max(0, annualSpending - payload.annualAmountCents);
          }
        } else if (payload.changeBps != null) {
          annualSpending = annualSpending + applyBps(annualSpending, payload.changeBps);
        }
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Changement de dépenses',
          amountCents: 0,
        });
      } else if (type === 'investment_contribution_change') {
        const payload = event.payload as InvestmentContributionChangePayload;
        annualInvestmentContribution = payload.annualInvestmentContributionCents ?? 0;
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Changement de versements',
          amountCents: 0,
        });
      } else if (type === 'one_time_income' || type === 'inheritance') {
        const payload = event.payload as OneTimeCashflowPayload;
        const amount = payload.amountCents ?? 0;
        const toInvestments = payload.destination === 'investment' || payload.source === 'investments';
        if (toInvestments) {
          investments += amount;
        } else {
          cash += amount;
        }
        lineItems.push({
          kind: 'event',
          label:
            event.title ??
            event.label ??
            (type === 'inheritance' ? 'Héritage' : 'Revenu ponctuel'),
          amountCents: amount,
        });
      } else if (type === 'one_time_expense') {
        const payload = event.payload as OneTimeCashflowPayload;
        const amount = payload.amountCents ?? 0;
        const order: FundingSource[] =
          payload.source === 'investments'
            ? ['investment_portfolio', 'available_cash']
            : ['available_cash', 'investment_portfolio'];
        const drawn = drawFunds(amount, cash, investments, order, emergencyFloor, false);
        cash = drawn.cash;
        investments = drawn.investments;
        if (drawn.shortfall > 0) {
          cash -= drawn.shortfall;
        }
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Dépense ponctuelle',
          amountCents: -amount,
        });
      } else if (type === 'home_purchase') {
        const payload = normalizeHomePayload(event.payload as Record<string, unknown>);
        const priceToday = payload.purchasePriceCents;
        const price = Math.round(priceToday * inflationFactor);
        const deposit = computeDepositCents(payload, price);
        const costs = payload.purchaseTaxCents + payload.legalAndMovingCostsCents;
        const need = deposit + costs;
        const drawn = drawFunds(
          need,
          cash,
          investments,
          payload.fundingOrder,
          emergencyFloor,
          Boolean(payload.allowEmergencyFund),
        );
        cash = drawn.cash;
        investments = drawn.investments;
        if (drawn.shortfall > 0) {
          cash -= drawn.shortfall;
        }

        const loan = Math.max(0, price - deposit);
        realEstate += price;
        if (payload.annualMaintenanceBps > 0) {
          maintenanceSpendingBps = payload.annualMaintenanceBps;
        }
        if (loan > 0) {
          const termMonths = payload.termYears * 12;
          mortgages.push({
            name: payload.name ?? event.title ?? event.label ?? 'Nouveau crédit immobilier',
            balanceCents: loan,
            interestRateBps: payload.interestRateBps,
            termMonthsRemaining: termMonths,
            monthlyPaymentCents: computeMonthlyPayment(loan, payload.interestRateBps, termMonths),
          });
        }

        homePurchaseYear = year;
        liquidAssetsAfterHomePurchaseNominalCents = cash + investments;
        liquidAssetsAfterHomePurchaseCents = toReal(cash + investments);
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Achat immobilier',
          amountCents: -need,
        });
      } else if (type === 'marriage') {
        // Narrative for now — tax impact comes later.
        lineItems.push({
          kind: 'event',
          label: event.title ?? event.label ?? 'Mariage',
          amountCents: 0,
        });
      }
    }

    let incomeCents = 0;
    if (!retired) {
      for (const member of input.members) {
        if (stoppedWorking.has(member.id)) {
          continue;
        }
        const baseSalary = salaryOverride.get(member.id) ?? member.annualSalaryCents;
        if (baseSalary == null) {
          continue;
        }
        const grown = Math.round(baseSalary * Math.pow(1 + a.salaryGrowthBps / 10000, offset));
        incomeCents += grown;
        lineItems.push({
          kind: 'salary',
          label: `Salaire — ${member.firstName}`,
          amountCents: grown,
        });
      }
    } else if (retirementIncomeAnnualCents > 0) {
      incomeCents += retirementIncomeAnnualCents;
      lineItems.push({
        kind: 'salary',
        label: 'Revenus après retraite',
        amountCents: retirementIncomeAnnualCents,
      });
    }

    const maintenance =
      maintenanceSpendingBps > 0 ? applyBps(realEstate, maintenanceSpendingBps) : 0;
    const spendingThisYear =
      Math.round(annualSpending * Math.pow(1 + a.inflationBps / 10000, offset)) + maintenance;
    cash += incomeCents;
    cash -= spendingThisYear;
    lineItems.push({
      kind: 'spending',
      label: 'Dépenses du foyer',
      amountCents: -spendingThisYear,
    });

    if (!retired && annualInvestmentContribution > 0) {
      const contribution = annualInvestmentContribution;
      const fromCash = Math.min(Math.max(cash, 0), contribution);
      cash -= fromCash;
      investments += fromCash;
      if (fromCash > 0) {
        lineItems.push({
          kind: 'investment_contribution',
          label: 'Versement investissement',
          amountCents: -fromCash,
        });
      }
    }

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

    const cashBeforeGrowth = cash;
    const invBeforeGrowth = investments;
    cash = grow(Math.max(cash, 0), a.cashReturnBps) + Math.min(cash, 0);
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

    if (cashReal < minCashReal) minCashReal = cashReal;
    if (cash < minCashNominal) minCashNominal = cash;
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
