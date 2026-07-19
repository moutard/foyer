import type { AmortizationDTO, Currency, LiabilityRepaymentType } from '@finance/shared';

export interface AmortizationInput {
  currency: Currency;
  repaymentType?: LiabilityRepaymentType;
  originalAmountCents: number | null;
  interestRateBps: number | null;
  termMonths: number | null;
  startDate: string | null;
  currentBalanceCents: number;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

/**
 * Derives a standard fixed-rate (annuity) amortization schedule from a loan's
 * characteristics. Returns null when the required fields are missing, so the UI
 * can prompt the user to fill them in rather than showing wrong numbers.
 */
export function computeAmortization(input: AmortizationInput, now = new Date()): AmortizationDTO | null {
  if (input.repaymentType === 'fixed_due_date') {
    return null;
  }
  const { originalAmountCents, interestRateBps, termMonths, startDate, currentBalanceCents } = input;
  if (originalAmountCents == null || interestRateBps == null || termMonths == null || !startDate || termMonths <= 0) {
    return null;
  }

  const principal = originalAmountCents;
  const monthlyRate = interestRateBps / 10000 / 12;
  const n = termMonths;

  const monthlyPaymentCents =
    monthlyRate === 0
      ? Math.round(principal / n)
      : Math.round((principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n)));

  // Amortization schedule: outstanding capital at each month boundary.
  const start = new Date(startDate);
  const schedule: AmortizationDTO['schedule'] = [];
  let balance = principal;
  schedule.push({ date: start.toISOString().slice(0, 10), outstandingCapitalCents: balance });
  for (let month = 1; month <= n; month += 1) {
    const interest = Math.round(balance * monthlyRate);
    const capital = monthlyPaymentCents - interest;
    balance = Math.max(0, balance - capital);
    schedule.push({
      date: addMonths(start, month).toISOString().slice(0, 10),
      outstandingCapitalCents: balance,
    });
  }

  const paidMonths = Math.max(0, Math.min(n, monthsBetween(start, now)));
  const remainingMonths = n - paidMonths;
  const totalCostCents = monthlyPaymentCents * n;
  const totalInterestCents = totalCostCents - principal;
  const reimbursedCapitalCents = principal - currentBalanceCents;
  const repaidPct = principal !== 0 ? reimbursedCapitalCents / principal : 0;

  // Split of the next payment, based on the actual current balance.
  const monthlyInterestCents = Math.round(currentBalanceCents * monthlyRate);
  const monthlyCapitalCents = monthlyPaymentCents - monthlyInterestCents;

  return {
    currency: input.currency,
    monthlyPaymentCents,
    monthlyCapitalCents,
    monthlyInterestCents,
    interestRateBps,
    totalCostCents,
    totalInterestCents,
    originalAmountCents: principal,
    reimbursedCapitalCents,
    outstandingCapitalCents: currentBalanceCents,
    repaidPct,
    paidMonths,
    remainingMonths,
    termMonths: n,
    startDate: start.toISOString().slice(0, 10),
    lastPaymentDate: addMonths(start, n).toISOString().slice(0, 10),
    schedule,
  };
}
