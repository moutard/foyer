/**
 * Wire-format types shared between backend and frontend.
 * No runtime code here — this file only exists so both sides agree on API shapes.
 */

export type Currency = 'EUR' | 'GBP' | 'USD';

export const CURRENCIES: Currency[] = ['EUR', 'GBP', 'USD'];

export type AssetKind =
  | 'real_estate'
  | 'investment_account'
  | 'cash'
  | 'crypto'
  | 'startup_equity'
  | 'pension'
  | 'other';

export const ASSET_KINDS: AssetKind[] = [
  'real_estate',
  'investment_account',
  'cash',
  'crypto',
  'startup_equity',
  'pension',
  'other',
];

export type ValuationType = 'quantity' | 'direct';

export const LIABILITY_KINDS = ['mortgage', 'loan', 'other'] as const;
export type LiabilityKind = (typeof LIABILITY_KINDS)[number];

export const LIABILITY_REPAYMENT_TYPES = ['amortising', 'fixed_due_date'] as const;
export type LiabilityRepaymentType = (typeof LIABILITY_REPAYMENT_TYPES)[number];

// ---------------------------------------------------------------------------
// Family members & auth
// ---------------------------------------------------------------------------

/** Avatar keys map to /avatar-<key>.png in the frontend public folder. */
export const AVATAR_KEYS = [
  'alliance',
  'equilibre',
  'essentiel',
  'individu',
  'repere',
  'stable',
  'unique',
  'valeur',
] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

export interface FamilyMemberDTO {
  id: number;
  firstName: string;
  lastName: string;
  avatar: string | null;
  /** ISO date `YYYY-MM-DD`, null when unknown. */
  dateOfBirth: string | null;
  annualSalaryCents: number | null;
  salaryCurrency: Currency | null;
  hasLogin: boolean;
  createdAt: string;
}

export interface CreateFamilyMemberInput {
  firstName: string;
  lastName: string;
  avatar?: string | null;
  dateOfBirth?: string | null;
  annualSalaryCents?: number | null;
  salaryCurrency?: Currency | null;
}

export interface UpdateFamilyMemberInput {
  firstName?: string;
  lastName?: string;
  avatar?: string | null;
  dateOfBirth?: string | null;
  annualSalaryCents?: number | null;
  salaryCurrency?: Currency | null;
}

export interface AttachCredentialsInput {
  username: string;
  password: string;
}

export interface AuthUserDTO {
  userId: number;
  username: string;
  familyMemberId: number;
  firstName: string;
  lastName: string;
  avatar: string | null;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface BootstrapInput {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
}

export interface BootstrapStatusDTO {
  needsBootstrap: boolean;
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------

export interface AssetOwnerDTO {
  familyMemberId: number;
  firstName: string;
  lastName: string;
  avatar: string | null;
  ownershipBps: number;
}

export interface AssetDTO {
  id: number;
  name: string;
  kind: AssetKind;
  valuationType: ValuationType;
  currency: Currency;
  quantity: string | null;
  unitPriceCents: number | null;
  currentValueCents: number | null;
  /** quantity * unitPriceCents, or currentValueCents — always in the asset's native currency */
  computedValueCents: number;
  /** computedValueCents converted into the household display currency */
  valueInDisplayCurrencyCents: number;
  /** sum of linked liabilities' balances (converted to asset currency), 0 if none */
  linkedLiabilitiesBalanceCents: number;
  /** computedValueCents - linkedLiabilitiesBalanceCents */
  netEquityCents: number;
  /** change vs the earliest history point, in native currency */
  allTimeChangeCents: number;
  /** allTimeChangeCents converted into the household display currency (for cross-currency aggregation) */
  allTimeChangeInDisplayCurrencyCents: number;
  allTimeChangePct: number | null;
  /** tax wrapper: PEA, CTO, Assurance-vie, PEA-PME… (null if not applicable) */
  envelope: string | null;
  /** security identifier (mainly for imported holdings) */
  isin: string | null;
  notes: string | null;
  archived: boolean;
  owners: AssetOwnerDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AssetOwnerInput {
  familyMemberId: number;
  ownershipBps: number;
}

export interface CreateAssetInput {
  name: string;
  kind: AssetKind;
  valuationType: ValuationType;
  currency: Currency;
  quantity?: string | null;
  unitPriceCents?: number | null;
  currentValueCents?: number | null;
  envelope?: string | null;
  isin?: string | null;
  notes?: string | null;
  owners: AssetOwnerInput[];
}

export interface UpdateAssetInput {
  name?: string;
  kind?: AssetKind;
  quantity?: string | null;
  unitPriceCents?: number | null;
  currentValueCents?: number | null;
  envelope?: string | null;
  isin?: string | null;
  notes?: string | null;
  owners?: AssetOwnerInput[];
}

export interface AssetValueHistoryPointDTO {
  id: number;
  recordedAt: string;
  quantity: string | null;
  unitPriceCents: number | null;
  currentValueCents: number | null;
  computedValueCents: number;
}

// ---------------------------------------------------------------------------
// Statement import (parse a bank PDF with the local LLM)
// ---------------------------------------------------------------------------

/** One holding proposed from a parsed statement, ready to review before creation. */
export interface ImportedAssetProposalDTO {
  name: string;
  isin: string | null;
  kind: AssetKind;
  valuationType: ValuationType;
  currency: Currency;
  quantity: string | null;
  unitPriceCents: number | null;
  currentValueCents: number | null;
  /** value in the statement's currency, for display/ranking */
  computedValueCents: number;
}

export interface AnalyzeStatementInput {
  /** base64-encoded PDF */
  fileBase64: string;
}

export interface AnalyzeStatementResultDTO {
  proposals: ImportedAssetProposalDTO[];
  /** valuation date detected in the statement (YYYY-MM-DD), or null */
  statementDate: string | null;
  /** tax wrapper detected in the statement (PEA, CTO…), or null */
  envelope: string | null;
}

export interface CreateImportedAssetsInput {
  /** date the values are valued at — used to date the history point (for old statements) */
  asOfDate?: string | null;
  assets: CreateAssetInput[];
}

export interface CreateImportedAssetsResultDTO {
  created: number;
  updated: number;
}

// ---------------------------------------------------------------------------
// Liabilities
// ---------------------------------------------------------------------------

export interface LiabilityDTO {
  id: number;
  name: string;
  kind: LiabilityKind;
  currency: Currency;
  repaymentType: LiabilityRepaymentType;
  currentBalanceCents: number;
  originalAmountCents: number | null;
  interestRateBps: number | null;
  startDate: string | null;
  dueDate: string | null;
  termMonths: number | null;
  linkedAssetId: number | null;
  linkedAssetName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLiabilityInput {
  name: string;
  kind: LiabilityKind;
  currency: Currency;
  repaymentType?: LiabilityRepaymentType;
  currentBalanceCents: number;
  originalAmountCents?: number | null;
  interestRateBps?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  termMonths?: number | null;
  linkedAssetId?: number | null;
  notes?: string | null;
}

export interface UpdateLiabilityInput {
  name?: string;
  kind?: LiabilityKind;
  repaymentType?: LiabilityRepaymentType;
  currentBalanceCents?: number;
  originalAmountCents?: number | null;
  interestRateBps?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  termMonths?: number | null;
  linkedAssetId?: number | null;
  notes?: string | null;
}

export interface LiabilityBalanceHistoryPointDTO {
  id: number;
  recordedAt: string;
  balanceCents: number;
}

export interface AmortizationSchedulePointDTO {
  date: string;
  outstandingCapitalCents: number;
}

/** Derived loan characteristics — null when the liability lacks the fields needed to compute them. */
export interface AmortizationDTO {
  currency: Currency;
  monthlyPaymentCents: number;
  /** capital portion of the next payment */
  monthlyCapitalCents: number;
  /** interest portion of the next payment */
  monthlyInterestCents: number;
  interestRateBps: number;
  totalCostCents: number;
  totalInterestCents: number;
  originalAmountCents: number;
  reimbursedCapitalCents: number;
  outstandingCapitalCents: number;
  repaidPct: number;
  paidMonths: number;
  remainingMonths: number;
  termMonths: number;
  startDate: string;
  lastPaymentDate: string;
  schedule: AmortizationSchedulePointDTO[];
}

// ---------------------------------------------------------------------------
// Exchange rates
// ---------------------------------------------------------------------------

export interface ExchangeRateDTO {
  id: number;
  baseCurrency: Currency;
  quoteCurrency: Currency;
  rate: number;
  asOfDate: string;
  source: string;
  fetchedAt: string;
}

export interface RefreshExchangeRatesResultDTO {
  updated: ExchangeRateDTO[];
}

// ---------------------------------------------------------------------------
// Net worth aggregation
// ---------------------------------------------------------------------------

export interface NetWorthByTypeDTO {
  kind: AssetKind;
  valueCents: number;
  pct: number;
}

export interface NetWorthSummaryDTO {
  displayCurrency: Currency;
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  totalNetWorthCents: number;
  allTimeChangeCents: number;
  allTimeChangePct: number | null;
  byType: NetWorthByTypeDTO[];
}

export interface NetWorthHistoryPointDTO {
  date: string;
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  totalNetWorthCents: number;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export interface SettingsDTO {
  displayCurrency: Currency;
  lastExchangeRateRefreshAt: string | null;
  onboardingCompletedAt: string | null;
}

export interface UpdateSettingsInput {
  displayCurrency?: Currency;
  /** When true, stamps onboardingCompletedAt to now. */
  onboardingCompleted?: boolean;
}

export interface DatabaseInfoDTO {
  /** absolute path to the SQLite file currently in use */
  path: string;
  exists: boolean;
  sizeBytes: number;
  /** the containing directory is writable */
  dirWritable: boolean;
  /** using the built-in default location (no custom path set) */
  isDefault: boolean;
}

export interface SetDatabaseLocationInput {
  path: string;
}

// ---------------------------------------------------------------------------
// Assistant (local LLM)
// ---------------------------------------------------------------------------

export type ChatRole = 'user' | 'assistant';

export interface ChatMessageDTO {
  role: ChatRole;
  content: string;
}

export interface AssistantChatInput {
  /** existing conversation to continue; omit to start a new one */
  conversationId?: number;
  /** the new user message */
  content: string;
}

export interface ConversationSummaryDTO {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetailDTO {
  id: number;
  title: string;
  messages: ChatMessageDTO[];
}

export interface AssistantStatusDTO {
  /** Ollama runtime reachable */
  available: boolean;
  /** configured model name */
  model: string;
  /** the configured model is installed and ready */
  modelReady: boolean;
  /** models currently installed in Ollama */
  installedModels: string[];
}

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

export type BudgetRecurrence = 'monthly' | 'annual';

export type BudgetIconKey =
  | 'home'
  | 'bank'
  | 'shopping'
  | 'education'
  | 'withdrawals'
  | 'food'
  | 'care'
  | 'transport'
  | 'health'
  | 'other';

export const BUDGET_ICON_KEYS: BudgetIconKey[] = [
  'home',
  'bank',
  'shopping',
  'education',
  'withdrawals',
  'food',
  'care',
  'transport',
  'health',
  'other',
];

export interface BudgetMonthDTO {
  id: number;
  year: number;
  month: number;
  source: 'manual' | 'statement';
  notes: string | null;
}

export interface BudgetLineDTO {
  id: number;
  categoryId: number;
  monthId: number | null;
  label: string | null;
  amountCents: number;
  currency: Currency;
  recurrence: BudgetRecurrence;
  notes: string | null;
  /** Amount converted to monthly cents in display currency. */
  monthlyAmountCents: number;
  /** Amount converted to annual cents in display currency. */
  annualAmountCents: number;
}

export interface BudgetCategoryDTO {
  id: number;
  name: string;
  iconKey: BudgetIconKey;
  color: string;
  sortOrder: number;
  lines: BudgetLineDTO[];
  monthlyTotalCents: number;
  annualTotalCents: number;
  pctOfTotal: number;
}

export interface BudgetDTO {
  displayCurrency: Currency;
  /** Null = recurring plan (used by the financial plan). Set = a calendar month. */
  month: BudgetMonthDTO | null;
  categories: BudgetCategoryDTO[];
  monthlyTotalCents: number;
  annualTotalCents: number;
}

export interface CreateBudgetCategoryInput {
  name: string;
  iconKey?: BudgetIconKey;
  color?: string;
}

export interface UpdateBudgetCategoryInput {
  name?: string;
  iconKey?: BudgetIconKey;
  color?: string;
  sortOrder?: number;
}

export interface CreateBudgetLineInput {
  categoryId: number;
  /** Null/omitted = recurring plan. */
  monthId?: number | null;
  label?: string | null;
  amountCents: number;
  currency: Currency;
  recurrence?: BudgetRecurrence;
  notes?: string | null;
}

export interface UpdateBudgetLineInput {
  categoryId?: number;
  label?: string | null;
  amountCents?: number;
  currency?: Currency;
  recurrence?: BudgetRecurrence;
  notes?: string | null;
}

export interface CreateBudgetMonthInput {
  year: number;
  month: number;
  notes?: string | null;
}

/** One debit from a bank statement, categorized for budget import. */
export interface BudgetStatementTransactionDTO {
  date: string | null;
  label: string;
  amountCents: number;
  currency: Currency;
  /** Matched budget category id (or null if unmatched → Autre). */
  categoryId: number | null;
  categoryKey: BudgetIconKey;
  include: boolean;
}

export interface AnalyzeBudgetStatementResultDTO {
  year: number;
  month: number;
  currency: Currency;
  transactions: BudgetStatementTransactionDTO[];
}

export interface ApplyBudgetStatementInput {
  year: number;
  month: number;
  currency: Currency;
  /** Reviewed transactions to aggregate into the month's budget lines. */
  transactions: Array<{
    label: string;
    amountCents: number;
    currency: Currency;
    categoryId: number;
    include?: boolean;
  }>;
}

export interface ApplyBudgetStatementResultDTO {
  month: BudgetMonthDTO;
  lineCount: number;
  totalCents: number;
}

// ---------------------------------------------------------------------------
// Plan / scenarios
// ---------------------------------------------------------------------------

export type ScenarioBalanceKind =
  | 'cash'
  | 'investments'
  | 'real_estate'
  | 'pension'
  | 'other_asset'
  | 'mortgage';

export type ScenarioEventType =
  | 'home_purchase'
  | 'retirement'
  | 'income_change'
  | 'spending_change'
  | 'one_time_expense'
  | 'one_time_income'
  | 'investment_contribution_change'
  | 'inheritance'
  | 'marriage'
  | 'stop_working'; // legacy — prefer income_change

export const SCENARIO_EVENT_TYPES: ScenarioEventType[] = [
  'home_purchase',
  'retirement',
  'income_change',
  'spending_change',
  'one_time_expense',
  'one_time_income',
  'investment_contribution_change',
  'inheritance',
  'marriage',
  'stop_working',
];

export type FundingSource = 'available_cash' | 'investment_portfolio';
export type DepositType = 'percentage' | 'amount';
export type AmountChangeMode = 'replace' | 'increase_by' | 'decrease_by';
export type CashDestination = 'cash' | 'investment';

export interface ScenarioMemberDTO {
  id: number;
  familyMemberId: number | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  annualSalaryCents: number | null;
  salaryCurrency: Currency | null;
}

export interface ScenarioBalanceDTO {
  id: number;
  kind: ScenarioBalanceKind;
  name: string;
  amountCents: number;
  currency: Currency;
  metadata: Record<string, unknown> | null;
}

/** @deprecated Use HomePurchasePayload — kept for reading old payloads. */
export interface BuyHomePayload {
  purchasePriceCents: number;
  depositPctBps: number;
  interestRateBps: number;
  termMonths: number;
  name?: string;
}

export interface HomePurchasePayload {
  purchasePriceCents: number;
  depositType: DepositType;
  /** Percent points * 100 as bps when percentage; cents when amount. */
  depositValue: number;
  interestRateBps: number;
  termYears: number;
  purchaseTaxCents: number;
  legalAndMovingCostsCents: number;
  annualMaintenanceBps: number;
  fundingOrder: FundingSource[];
  allowEmergencyFund?: boolean;
  name?: string;
  /** Legacy fields still accepted when migrating old events. */
  depositPctBps?: number;
  termMonths?: number;
}

export interface RetirementPayload {
  scenarioMemberId?: number;
  retirementAge?: number;
  incomeAfterRetirementAnnualCents?: number;
}

export interface IncomeChangePayload {
  scenarioMemberId?: number;
  mode: AmountChangeMode;
  annualAmountCents: number;
  /** Set when created by the first-login wizard (dedupe seeding). */
  seededBy?: 'onboarding';
}

export interface MarriagePayload {
  spouseScenarioMemberId?: number;
  /** Reserved for future tax modelling. */
  jointTaxation?: boolean;
  /** Set when created by the first-login wizard (dedupe seeding). */
  seededBy?: 'onboarding';
}

export interface StopWorkingPayload {
  /** Scenario member id; omit to stop all working members. */
  scenarioMemberId?: number;
}

export interface OneTimeCashflowPayload {
  amountCents: number;
  /** Prefer drawing from / adding to cash vs investments. */
  source?: 'cash' | 'investments';
  destination?: CashDestination;
}

export interface SpendingChangePayload {
  mode?: AmountChangeMode;
  annualAmountCents?: number;
  /** Absolute annual spending override from this year onward (display currency). */
  annualSpendingCents?: number;
  /** Or a relative change in basis points applied to current spending. */
  changeBps?: number;
  recurring?: boolean;
  endYear?: number;
}

export interface InvestmentContributionChangePayload {
  annualInvestmentContributionCents: number;
}

export type ScenarioEventPayload =
  | HomePurchasePayload
  | BuyHomePayload
  | RetirementPayload
  | IncomeChangePayload
  | MarriagePayload
  | StopWorkingPayload
  | OneTimeCashflowPayload
  | SpendingChangePayload
  | InvestmentContributionChangePayload
  | Record<string, never>;

export interface ScenarioEventDTO {
  id: number;
  type: ScenarioEventType;
  year: number;
  title: string | null;
  label: string | null;
  description: string | null;
  enabled: boolean;
  payload: ScenarioEventPayload;
}

export interface ScenarioAssumptionsDTO {
  inflationBps: number;
  salaryGrowthBps: number;
  investmentReturnBps: number;
  cashReturnBps: number;
  annualInvestmentContributionCents: number;
  retirementAge: number;
  retirementSpendingCents: number | null;
  projectionEndAge: number;
  /** Null means use seeded annual spending from budget. */
  annualSpendingCents: number | null;
  displayCurrency: Currency;
  /** Cash below this floor is not used for deposits/expenses unless allowEmergencyFund. */
  emergencyFundFloorCents: number;
}

export interface EventImpactPreviewDTO {
  cashDeltaCents: number;
  investmentsDeltaCents: number;
  mortgageDeltaCents: number;
  monthlyPaymentDeltaCents: number;
  warnings: string[];
}

export interface ScenarioDTO {
  id: number;
  name: string;
  /** What this scenario is testing — free-text hypothesis. */
  hypothesis: string | null;
  isBaseline: boolean;
  seededAt: string;
  seededAnnualSpendingCents: number;
  assumptions: ScenarioAssumptionsDTO;
  members: ScenarioMemberDTO[];
  balances: ScenarioBalanceDTO[];
  events: ScenarioEventDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface ScenarioSummaryDTO {
  id: number;
  name: string;
  hypothesis: string | null;
  isBaseline: boolean;
  seededAt: string;
  updatedAt: string;
  eventCount: number;
  /** Compact assumption snapshot for list/compare UI. */
  assumptionSummary: ScenarioAssumptionSummaryDTO;
}

export interface ScenarioAssumptionSummaryDTO {
  inflationBps: number;
  salaryGrowthBps: number;
  investmentReturnBps: number;
  cashReturnBps: number;
  retirementAge: number;
  annualSpendingCents: number | null;
  seededAnnualSpendingCents: number;
  eventLabels: string[];
}

export interface DuplicateScenarioInput {
  name: string;
  hypothesis?: string | null;
}

export interface UpdateScenarioMetaInput {
  name?: string;
  hypothesis?: string | null;
}

export interface UpdateScenarioAssumptionsInput {
  inflationBps?: number;
  salaryGrowthBps?: number;
  investmentReturnBps?: number;
  cashReturnBps?: number;
  annualInvestmentContributionCents?: number;
  retirementAge?: number;
  retirementSpendingCents?: number | null;
  projectionEndAge?: number;
  annualSpendingCents?: number | null;
  emergencyFundFloorCents?: number;
}

export interface CreateScenarioEventInput {
  type: ScenarioEventType;
  year: number;
  title?: string | null;
  label?: string | null;
  description?: string | null;
  enabled?: boolean;
  payload?: ScenarioEventPayload;
}

export interface UpdateScenarioEventInput {
  type?: ScenarioEventType;
  year?: number;
  title?: string | null;
  label?: string | null;
  description?: string | null;
  enabled?: boolean;
  payload?: ScenarioEventPayload;
}

export type ProjectionLineItemKind =
  | 'salary'
  | 'spending'
  | 'investment_contribution'
  | 'cash_growth'
  | 'investment_growth'
  | 'real_estate_growth'
  | 'mortgage_payment'
  | 'mortgage_interest'
  | 'event'
  | 'transfer'
  | 'other';

export interface ProjectionLineItemDTO {
  kind: ProjectionLineItemKind;
  label: string;
  amountCents: number;
}

export interface ProjectionYearDTO {
  year: number;
  age: number;
  /** Balances below are in today's purchasing power (deflated by inflation). */
  cashCents: number;
  investmentsCents: number;
  realEstateCents: number;
  pensionCents: number;
  otherAssetsCents: number;
  mortgageBalanceCents: number;
  liquidAssetsCents: number;
  netWorthCents: number;
  /** Nominal net worth in that year's euros (before inflation deflation). */
  netWorthNominalCents: number;
  /** Income/spending line items remain in that year's nominal euros. */
  incomeCents: number;
  spendingCents: number;
  lineItems: ProjectionLineItemDTO[];
}

export interface ProjectionSummaryDTO {
  retirementYear: number | null;
  homePurchaseYear: number | null;
  ranOutOfLiquidAssets: boolean;
  firstInsolvencyYear: number | null;

  /** Today's euros (inflation-adjusted). */
  netWorthAtRetirementCents: number | null;
  liquidAssetsAfterHomePurchaseCents: number | null;
  mortgageBalanceAtEndCents: number;
  portfolioAtEndCents: number;
  netWorthAtEndCents: number;
  totalInterestPaidCents: number;
  minCashCents: number;

  /** Nominal euros (that year's money). */
  netWorthAtRetirementNominalCents: number | null;
  liquidAssetsAfterHomePurchaseNominalCents: number | null;
  mortgageBalanceAtEndNominalCents: number;
  portfolioAtEndNominalCents: number;
  netWorthAtEndNominalCents: number;
  totalInterestPaidNominalCents: number;
  minCashNominalCents: number;
}

export interface ProjectionDTO {
  scenarioId: number;
  currency: Currency;
  years: ProjectionYearDTO[];
  summary: ProjectionSummaryDTO;
}

// ---------------------------------------------------------------------------
// Generic API error shape
// ---------------------------------------------------------------------------

export interface ApiErrorDTO {
  error: string;
  details?: unknown;
}
