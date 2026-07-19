import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from './client';
import {
  assetOwners,
  assets,
  assetValueHistory,
  exchangeRates,
  familyMembers,
  liabilities,
  liabilityBalanceHistory,
  settings,
  users,
} from './schema';

function monthsAgo(n: number): Date {
  const date = new Date();
  date.setMonth(date.getMonth() - n);
  return date;
}

function main() {
  console.log('Seeding database with demo data...');

  const alex = db
    .insert(familyMembers)
    .values({ firstName: 'Alex', lastName: 'Martin', avatar: 'alliance' })
    .returning()
    .get();
  const jordan = db
    .insert(familyMembers)
    .values({ firstName: 'Jordan', lastName: 'Martin', avatar: 'equilibre' })
    .returning()
    .get();

  const demoPassword = 'changeme123';
  const passwordHash = bcrypt.hashSync(demoPassword, 10);
  db.insert(users)
    .values([
      { familyMemberId: alex.id, username: 'alex', passwordHash },
      { familyMemberId: jordan.id, username: 'jordan', passwordHash },
    ])
    .run();

  // --- Real estate + mortgage -------------------------------------------------
  const property = db
    .insert(assets)
    .values({
      name: '22 Rue Manin, 75019 Paris',
      kind: 'real_estate',
      valuationType: 'direct',
      currency: 'EUR',
      currentValueCents: 51665600,
    })
    .returning()
    .get();
  db.insert(assetOwners)
    .values([
      { assetId: property.id, familyMemberId: alex.id, ownershipBps: 5000 },
      { assetId: property.id, familyMemberId: jordan.id, ownershipBps: 5000 },
    ])
    .run();
  db.insert(assetValueHistory)
    .values([
      { assetId: property.id, recordedAt: monthsAgo(6), currentValueCents: 49000000, computedValueCents: 49000000 },
      { assetId: property.id, recordedAt: monthsAgo(3), currentValueCents: 50500000, computedValueCents: 50500000 },
      { assetId: property.id, recordedAt: monthsAgo(1), currentValueCents: 51200000, computedValueCents: 51200000 },
      { assetId: property.id, recordedAt: new Date(), currentValueCents: 51665600, computedValueCents: 51665600 },
    ])
    .run();

  const mortgage = db
    .insert(liabilities)
    .values({
      name: 'Crédit immobilier - 22 Rue Manin',
      kind: 'mortgage',
      currency: 'EUR',
      repaymentType: 'amortising',
      currentBalanceCents: 29500000,
      originalAmountCents: 35000000,
      interestRateBps: 320,
      startDate: monthsAgo(36).toISOString().slice(0, 10),
      termMonths: 240,
      linkedAssetId: property.id,
    })
    .returning()
    .get();
  db.insert(liabilityBalanceHistory)
    .values([
      { liabilityId: mortgage.id, recordedAt: monthsAgo(6), balanceCents: 31000000 },
      { liabilityId: mortgage.id, recordedAt: monthsAgo(3), balanceCents: 30500000 },
      { liabilityId: mortgage.id, recordedAt: monthsAgo(1), balanceCents: 30000000 },
      { liabilityId: mortgage.id, recordedAt: new Date(), balanceCents: 29500000 },
    ])
    .run();

  // --- Investment account (quantity-based, EUR) -------------------------------
  const pea = db
    .insert(assets)
    .values({
      name: 'PEA BoursoBank',
      kind: 'investment_account',
      valuationType: 'quantity',
      currency: 'EUR',
      quantity: '100',
      unitPriceCents: 220725,
    })
    .returning()
    .get();
  db.insert(assetOwners).values({ assetId: pea.id, familyMemberId: alex.id, ownershipBps: 10000 }).run();
  db.insert(assetValueHistory)
    .values([
      { assetId: pea.id, recordedAt: monthsAgo(6), quantity: '100', unitPriceCents: 187600, computedValueCents: 18760000 },
      { assetId: pea.id, recordedAt: monthsAgo(3), quantity: '100', unitPriceCents: 204300, computedValueCents: 20430000 },
      { assetId: pea.id, recordedAt: monthsAgo(1), quantity: '100', unitPriceCents: 213900, computedValueCents: 21390000 },
      { assetId: pea.id, recordedAt: new Date(), quantity: '100', unitPriceCents: 220725, computedValueCents: 22072500 },
    ])
    .run();

  // --- Crypto (quantity-based, USD) -------------------------------------------
  const crypto = db
    .insert(assets)
    .values({
      name: 'Portefeuille Crypto',
      kind: 'crypto',
      valuationType: 'quantity',
      currency: 'USD',
      quantity: '1.5',
      unitPriceCents: 6500000,
    })
    .returning()
    .get();
  db.insert(assetOwners).values({ assetId: crypto.id, familyMemberId: alex.id, ownershipBps: 10000 }).run();
  db.insert(assetValueHistory)
    .values([
      { assetId: crypto.id, recordedAt: monthsAgo(6), quantity: '1.5', unitPriceCents: 4800000, computedValueCents: 7200000 },
      { assetId: crypto.id, recordedAt: monthsAgo(3), quantity: '1.5', unitPriceCents: 5900000, computedValueCents: 8850000 },
      { assetId: crypto.id, recordedAt: monthsAgo(1), quantity: '1.5', unitPriceCents: 6100000, computedValueCents: 9150000 },
      { assetId: crypto.id, recordedAt: new Date(), quantity: '1.5', unitPriceCents: 6500000, computedValueCents: 9750000 },
    ])
    .run();

  // --- Cash (direct, EUR) ------------------------------------------------------
  const cash = db
    .insert(assets)
    .values({
      name: 'Livret Bourso+',
      kind: 'cash',
      valuationType: 'direct',
      currency: 'EUR',
      currentValueCents: 9592400,
    })
    .returning()
    .get();
  db.insert(assetOwners).values({ assetId: cash.id, familyMemberId: jordan.id, ownershipBps: 10000 }).run();
  db.insert(assetValueHistory)
    .values([
      { assetId: cash.id, recordedAt: monthsAgo(6), currentValueCents: 8800000, computedValueCents: 8800000 },
      { assetId: cash.id, recordedAt: monthsAgo(3), currentValueCents: 9100000, computedValueCents: 9100000 },
      { assetId: cash.id, recordedAt: monthsAgo(1), currentValueCents: 9400000, computedValueCents: 9400000 },
      { assetId: cash.id, recordedAt: new Date(), currentValueCents: 9592400, computedValueCents: 9592400 },
    ])
    .run();

  // --- Pension (direct, EUR) ---------------------------------------------------
  const pension = db
    .insert(assets)
    .values({
      name: 'Plan Épargne Retraite',
      kind: 'pension',
      valuationType: 'direct',
      currency: 'EUR',
      currentValueCents: 2200000,
    })
    .returning()
    .get();
  db.insert(assetOwners).values({ assetId: pension.id, familyMemberId: alex.id, ownershipBps: 10000 }).run();
  db.insert(assetValueHistory)
    .values([
      { assetId: pension.id, recordedAt: monthsAgo(6), currentValueCents: 2050000, computedValueCents: 2050000 },
      { assetId: pension.id, recordedAt: monthsAgo(3), currentValueCents: 2120000, computedValueCents: 2120000 },
      { assetId: pension.id, recordedAt: monthsAgo(1), currentValueCents: 2170000, computedValueCents: 2170000 },
      { assetId: pension.id, recordedAt: new Date(), currentValueCents: 2200000, computedValueCents: 2200000 },
    ])
    .run();

  // --- Exchange rates + settings -----------------------------------------------
  const today = new Date().toISOString().slice(0, 10);
  db.insert(exchangeRates)
    .values([
      { baseCurrency: 'EUR', quoteCurrency: 'GBP', rate: 0.86, asOfDate: today, source: 'seed' },
      { baseCurrency: 'EUR', quoteCurrency: 'USD', rate: 1.09, asOfDate: today, source: 'seed' },
    ])
    .run();

  db.insert(settings).values({ id: 1, displayCurrency: 'EUR' }).run();

  console.log('Done. Demo accounts:');
  console.log(`  username: alex   password: ${demoPassword}`);
  console.log(`  username: jordan password: ${demoPassword}`);
  console.log('Change these passwords before exposing the app beyond your own network.');
}

main();
