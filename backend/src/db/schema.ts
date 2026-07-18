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
export const LIABILITY_KIND_ENUM = ['mortgage', 'other'] as const;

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
  currentBalanceCents: integer('current_balance_cents').notNull(),
  originalAmountCents: integer('original_amount_cents'),
  interestRateBps: integer('interest_rate_bps'),
  startDate: text('start_date'),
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
