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

export type LiabilityKind = 'mortgage' | 'other';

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
  hasLogin: boolean;
  createdAt: string;
}

export interface CreateFamilyMemberInput {
  firstName: string;
  lastName: string;
  avatar?: string | null;
}

export interface UpdateFamilyMemberInput {
  firstName?: string;
  lastName?: string;
  avatar?: string | null;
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
  notes?: string | null;
  owners: AssetOwnerInput[];
}

export interface UpdateAssetInput {
  name?: string;
  kind?: AssetKind;
  quantity?: string | null;
  unitPriceCents?: number | null;
  currentValueCents?: number | null;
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
}

export interface CreateImportedAssetsInput {
  assets: CreateAssetInput[];
}

export interface CreateImportedAssetsResultDTO {
  created: number;
}

// ---------------------------------------------------------------------------
// Liabilities
// ---------------------------------------------------------------------------

export interface LiabilityDTO {
  id: number;
  name: string;
  kind: LiabilityKind;
  currency: Currency;
  currentBalanceCents: number;
  originalAmountCents: number | null;
  interestRateBps: number | null;
  startDate: string | null;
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
  currentBalanceCents: number;
  originalAmountCents?: number | null;
  interestRateBps?: number | null;
  startDate?: string | null;
  termMonths?: number | null;
  linkedAssetId?: number | null;
  notes?: string | null;
}

export interface UpdateLiabilityInput {
  name?: string;
  currentBalanceCents?: number;
  originalAmountCents?: number | null;
  interestRateBps?: number | null;
  startDate?: string | null;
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
}

export interface UpdateSettingsInput {
  displayCurrency?: Currency;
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
// Generic API error shape
// ---------------------------------------------------------------------------

export interface ApiErrorDTO {
  error: string;
  details?: unknown;
}
