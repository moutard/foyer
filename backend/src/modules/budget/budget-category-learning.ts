import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/client';
import { budgetCategories, budgetCategoryRules } from '../../db/schema';

const SKIP_TOKENS = new Set([
  'carte',
  'paiement',
  'prelevement',
  'prélèvement',
  'virement',
  'debit',
  'débit',
  'cb',
  'visa',
  'mastercard',
  'prlv',
  'sepa',
]);

/** Normalize for stable matching (lowercase, strip diacritics / noise). */
export function normalizeMatchKey(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/cb\*?\d+/gi, ' ')
    .replace(/\d{2}\/\d{2}(?:\/\d{2,4})?/g, ' ')
    .replace(/[^a-z0-9|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract a reusable merchant key from a bank label.
 * e.g. "CARTE | CARREFOUR | CITY | CB*6152" → "carrefour"
 */
export function extractMerchantKey(label: string): string | null {
  const parts = label
    .split('|')
    .map((p) => normalizeMatchKey(p))
    .filter(Boolean);

  for (const part of parts) {
    if (part.length < 3) continue;
    if (SKIP_TOKENS.has(part)) continue;
    if (/^\d+$/.test(part)) continue;
    if (part.startsWith('cb')) continue;
    // Prefer a single merchant-like token (first word of the segment).
    const token = part.split(' ')[0]!;
    if (token.length >= 3 && !SKIP_TOKENS.has(token) && !/^\d+$/.test(token)) {
      return token;
    }
  }

  const full = normalizeMatchKey(label);
  if (!full || full.length < 3) return null;
  const first = full.split(/[\s|]/)[0]!;
  if (!first || SKIP_TOKENS.has(first) || first.length < 3) return null;
  return first;
}

export interface LearnedCategoryRule {
  matchKey: string;
  categoryId: number;
  categoryKey: string;
  categoryName: string;
  sampleLabel: string | null;
  hitCount: number;
}

export function listLearnedCategoryRules(limit = 80): LearnedCategoryRule[] {
  const rows = db
    .select({
      matchKey: budgetCategoryRules.matchKey,
      categoryId: budgetCategoryRules.categoryId,
      sampleLabel: budgetCategoryRules.sampleLabel,
      hitCount: budgetCategoryRules.hitCount,
      iconKey: budgetCategories.iconKey,
      categoryName: budgetCategories.name,
    })
    .from(budgetCategoryRules)
    .innerJoin(budgetCategories, eq(budgetCategoryRules.categoryId, budgetCategories.id))
    .orderBy(desc(budgetCategoryRules.hitCount))
    .limit(limit)
    .all();

  return rows.map((r) => ({
    matchKey: r.matchKey,
    categoryId: r.categoryId,
    categoryKey: r.iconKey,
    categoryName: r.categoryName,
    sampleLabel: r.sampleLabel,
    hitCount: r.hitCount,
  }));
}

export function lookupLearnedCategory(
  label: string,
): { categoryId: number; categoryKey: string } | null {
  const key = extractMerchantKey(label);
  if (!key) return null;
  const row = db
    .select({
      categoryId: budgetCategoryRules.categoryId,
      iconKey: budgetCategories.iconKey,
    })
    .from(budgetCategoryRules)
    .innerJoin(budgetCategories, eq(budgetCategoryRules.categoryId, budgetCategories.id))
    .where(eq(budgetCategoryRules.matchKey, key))
    .get();
  if (!row || row.iconKey == null) return null;
  return { categoryId: row.categoryId, categoryKey: row.iconKey };
}

/** Persist / reinforce a user correction (label → category). */
export function learnCategoryFromLabel(label: string, categoryId: number): void {
  const key = extractMerchantKey(label);
  if (!key) return;

  const category = db.select().from(budgetCategories).where(eq(budgetCategories.id, categoryId)).get();
  if (!category || category.archived) return;

  const existing = db
    .select()
    .from(budgetCategoryRules)
    .where(eq(budgetCategoryRules.matchKey, key))
    .get();

  if (existing) {
    db.update(budgetCategoryRules)
      .set({
        categoryId,
        sampleLabel: label.trim().slice(0, 200),
        hitCount: existing.hitCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(budgetCategoryRules.id, existing.id))
      .run();
  } else {
    db.insert(budgetCategoryRules)
      .values({
        matchKey: key,
        sampleLabel: label.trim().slice(0, 200),
        categoryId,
        hitCount: 1,
      })
      .run();
  }
}
