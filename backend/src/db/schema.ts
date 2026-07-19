import { sql } from 'drizzle-orm';
import { sqliteTable, integer, text, real, uniqueIndex } from 'drizzle-orm/sqlite-core';

const CURRENCY_ENUM = ['EUR', 'GBP', 'USD'] as const;
export const ASSET_KIND_ENUM = [
  'real_estate',
  'investment_account',
  'cash',
  'crypto',
  'startup_equity',
  'pension',
  'other',
] as const;
export const VALUATION_TYPE_ENUM = ['quantity', 'direct'] as const;
export const LIABILITY_KIND_ENUM = ['mortgage', 'loan', 'other'] as const;
export const LIABILITY_REPAYMENT_ENUM = ['amortising', 'fixed_due_date'] as const;

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
};

export const familyMembers = sqliteTable('family_members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  avatar: text('avatar'),
  dateOfBirth: text('date_of_birth'),
  annualSalaryCents: integer('annual_salary_cents'),
  salaryCurrency: text('salary_currency', { enum: CURRENCY_ENUM }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  familyMemberId: integer('family_member_id')
    .notNull()
    .unique()
    .references(() => familyMembers.id, { onDelete: 'cascade' }),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  lastLoginAt: integer('last_login_at', { mode: 'timestamp' }),
});

export const assets = sqliteTable('assets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  kind: text('kind', { enum: ASSET_KIND_ENUM }).notNull(),
  valuationType: text('valuation_type', { enum: VALUATION_TYPE_ENUM }).notNull(),
  currency: text('currency', { enum: CURRENCY_ENUM }).notNull(),
  // Stored as text to preserve arbitrary decimal precision (e.g. fractional crypto units).
  quantity: text('quantity'),
  unitPriceCents: integer('unit_price_cents'),
  currentValueCents: integer('current_value_cents'),
  // Tax wrapper (PEA, CTO, Assurance-vie…) and security identifier, mainly set by import.
  envelope: text('envelope'),
  isin: text('isin'),
  notes: text('notes'),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  ...timestamps,
});

export const assetOwners = sqliteTable(
  'asset_owners',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    assetId: integer('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    familyMemberId: integer('family_member_id')
      .notNull()
      .references(() => familyMembers.id, { onDelete: 'cascade' }),
    // Basis points (10000 = 100%).
    ownershipBps: integer('ownership_bps').notNull(),
  },
  (table) => ({
    assetMemberUnique: uniqueIndex('asset_owners_asset_member_unique').on(
      table.assetId,
      table.familyMemberId,
    ),
  }),
);

export const liabilities = sqliteTable('liabilities', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  kind: text('kind', { enum: LIABILITY_KIND_ENUM }).notNull(),
  currency: text('currency', { enum: CURRENCY_ENUM }).notNull(),
  repaymentType: text('repayment_type', { enum: LIABILITY_REPAYMENT_ENUM })
    .notNull()
    .default('amortising'),
  currentBalanceCents: integer('current_balance_cents').notNull(),
  originalAmountCents: integer('original_amount_cents'),
  interestRateBps: integer('interest_rate_bps'),
  startDate: text('start_date'),
  dueDate: text('due_date'),
  termMonths: integer('term_months'),
  linkedAssetId: integer('linked_asset_id').references(() => assets.id, { onDelete: 'set null' }),
  notes: text('notes'),
  ...timestamps,
});

export const assetValueHistory = sqliteTable('asset_value_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  assetId: integer('asset_id')
    .notNull()
    .references(() => assets.id, { onDelete: 'cascade' }),
  recordedAt: integer('recorded_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  quantity: text('quantity'),
  unitPriceCents: integer('unit_price_cents'),
  currentValueCents: integer('current_value_cents'),
  computedValueCents: integer('computed_value_cents').notNull(),
});

export const liabilityBalanceHistory = sqliteTable('liability_balance_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  liabilityId: integer('liability_id')
    .notNull()
    .references(() => liabilities.id, { onDelete: 'cascade' }),
  recordedAt: integer('recorded_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  balanceCents: integer('balance_cents').notNull(),
});

export const exchangeRates = sqliteTable('exchange_rates', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  baseCurrency: text('base_currency', { enum: CURRENCY_ENUM }).notNull(),
  quoteCurrency: text('quote_currency', { enum: CURRENCY_ENUM }).notNull(),
  rate: real('rate').notNull(),
  asOfDate: text('as_of_date').notNull(),
  source: text('source').notNull(),
  fetchedAt: integer('fetched_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  displayCurrency: text('display_currency', { enum: CURRENCY_ENUM }).notNull().default('EUR'),
  lastExchangeRateRefreshAt: integer('last_exchange_rate_refresh_at', { mode: 'timestamp' }),
  onboardingCompletedAt: integer('onboarding_completed_at', { mode: 'timestamp' }),
});

export const BUDGET_RECURRENCE_ENUM = ['monthly', 'annual'] as const;
export const BUDGET_ICON_ENUM = [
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
] as const;

export const budgetCategories = sqliteTable('budget_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  iconKey: text('icon_key', { enum: BUDGET_ICON_ENUM }).notNull().default('other'),
  color: text('color').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  ...timestamps,
});

/** A calendar month's budget (actuals from a statement). Null month_id on lines = recurring plan. */
export const budgetMonths = sqliteTable(
  'budget_months',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    year: integer('year').notNull(),
    month: integer('month').notNull(),
    source: text('source', { enum: ['manual', 'statement'] as const })
      .notNull()
      .default('manual'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => ({
    yearMonthUnique: uniqueIndex('budget_months_year_month_unique').on(t.year, t.month),
  }),
);

export const budgetLines = sqliteTable('budget_lines', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id')
    .notNull()
    .references(() => budgetCategories.id, { onDelete: 'cascade' }),
  /** Null = recurring plan (feeds financial plan). Set = that month's budget. */
  monthId: integer('month_id').references(() => budgetMonths.id, { onDelete: 'cascade' }),
  label: text('label'),
  amountCents: integer('amount_cents').notNull(),
  currency: text('currency', { enum: CURRENCY_ENUM }).notNull(),
  recurrence: text('recurrence', { enum: BUDGET_RECURRENCE_ENUM }).notNull().default('monthly'),
  notes: text('notes'),
  ...timestamps,
});

/**
 * Learned merchant/label → category mappings from user corrections on import.
 * `match_key` is a normalized merchant token (e.g. "carrefour").
 */
export const budgetCategoryRules = sqliteTable(
  'budget_category_rules',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    matchKey: text('match_key').notNull(),
    sampleLabel: text('sample_label'),
    categoryId: integer('category_id')
      .notNull()
      .references(() => budgetCategories.id, { onDelete: 'cascade' }),
    hitCount: integer('hit_count').notNull().default(1),
    ...timestamps,
  },
  (t) => ({
    matchKeyUnique: uniqueIndex('budget_category_rules_match_key_unique').on(t.matchKey),
  }),
);

export const SCENARIO_BALANCE_KIND_ENUM = [
  'cash',
  'investments',
  'real_estate',
  'pension',
  'other_asset',
  'mortgage',
] as const;

export const SCENARIO_EVENT_TYPE_ENUM = [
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
] as const;

export const scenarios = sqliteTable('scenarios', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** Free-text description of what this scenario tests (e.g. "achat 2029, apport 30%"). */
  hypothesis: text('hypothesis'),
  isBaseline: integer('is_baseline', { mode: 'boolean' }).notNull().default(false),
  seededAt: integer('seeded_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  seededAnnualSpendingCents: integer('seeded_annual_spending_cents').notNull().default(0),
  ...timestamps,
});

export const scenarioAssumptions = sqliteTable('scenario_assumptions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  scenarioId: integer('scenario_id')
    .notNull()
    .unique()
    .references(() => scenarios.id, { onDelete: 'cascade' }),
  inflationBps: integer('inflation_bps').notNull().default(200),
  salaryGrowthBps: integer('salary_growth_bps').notNull().default(200),
  investmentReturnBps: integer('investment_return_bps').notNull().default(700),
  cashReturnBps: integer('cash_return_bps').notNull().default(200),
  annualInvestmentContributionCents: integer('annual_investment_contribution_cents').notNull().default(0),
  retirementAge: integer('retirement_age').notNull().default(65),
  retirementSpendingCents: integer('retirement_spending_cents'),
  projectionEndAge: integer('projection_end_age').notNull().default(95),
  /** Null means use seededAnnualSpendingCents from the scenario. */
  annualSpendingCents: integer('annual_spending_cents'),
  displayCurrency: text('display_currency', { enum: CURRENCY_ENUM }).notNull().default('EUR'),
  emergencyFundFloorCents: integer('emergency_fund_floor_cents').notNull().default(0),
});

export const scenarioMembers = sqliteTable('scenario_members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  scenarioId: integer('scenario_id')
    .notNull()
    .references(() => scenarios.id, { onDelete: 'cascade' }),
  familyMemberId: integer('family_member_id').references(() => familyMembers.id, {
    onDelete: 'set null',
  }),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  dateOfBirth: text('date_of_birth'),
  annualSalaryCents: integer('annual_salary_cents'),
  salaryCurrency: text('salary_currency', { enum: CURRENCY_ENUM }),
});

export const scenarioBalances = sqliteTable('scenario_balances', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  scenarioId: integer('scenario_id')
    .notNull()
    .references(() => scenarios.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: SCENARIO_BALANCE_KIND_ENUM }).notNull(),
  name: text('name').notNull(),
  /** Asset value or mortgage outstanding balance, in cents. */
  amountCents: integer('amount_cents').notNull(),
  currency: text('currency', { enum: CURRENCY_ENUM }).notNull(),
  /** Mortgage metadata JSON: interestRateBps, termMonths, startDate, originalAmountCents. */
  metadataJson: text('metadata_json'),
});

export const scenarioEvents = sqliteTable('scenario_events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  scenarioId: integer('scenario_id')
    .notNull()
    .references(() => scenarios.id, { onDelete: 'cascade' }),
  type: text('type', { enum: SCENARIO_EVENT_TYPE_ENUM }).notNull(),
  /** Calendar year when the event occurs. */
  year: integer('year').notNull(),
  title: text('title'),
  label: text('label'),
  description: text('description'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  /** Event-specific payload JSON. */
  payloadJson: text('payload_json').notNull().default('{}'),
  ...timestamps,
});

export const CHAT_ROLE_ENUM = ['user', 'assistant'] as const;

export const conversations = sqliteTable('conversations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  ...timestamps,
});

export const chatMessages = sqliteTable('chat_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  conversationId: integer('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  role: text('role', { enum: CHAT_ROLE_ENUM }).notNull(),
  content: text('content').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});
