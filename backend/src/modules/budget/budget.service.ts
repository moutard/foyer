import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import type {
  ApplyBudgetStatementInput,
  ApplyBudgetStatementResultDTO,
  BudgetCategoryDTO,
  BudgetDTO,
  BudgetIconKey,
  BudgetLineDTO,
  BudgetMonthDTO,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  CreateBudgetMonthInput,
  Currency,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { db } from '../../db/client';
import { budgetCategories, budgetLines, budgetMonths } from '../../db/schema';
import { AppError } from '../../utils/AppError';
import { convert } from '../../utils/currency';
import { getDisplayCurrency } from '../settings/settings.service';
import { learnCategoryFromLabel } from './budget-category-learning';

const DEFAULT_CATEGORIES: Array<{
  name: string;
  iconKey: BudgetIconKey;
  color: string;
  sortOrder: number;
}> = [
  { name: 'Maison', iconKey: 'home', color: '#4C6EF5', sortOrder: 0 },
  { name: 'Banque', iconKey: 'bank', color: '#8B6914', sortOrder: 1 },
  { name: 'Shopping', iconKey: 'shopping', color: '#E64980', sortOrder: 2 },
  { name: 'Éducation & enfants', iconKey: 'education', color: '#E8A87C', sortOrder: 3 },
  { name: 'Retraits', iconKey: 'withdrawals', color: '#51CF66', sortOrder: 4 },
  { name: 'Alimentation', iconKey: 'food', color: '#FCC419', sortOrder: 5 },
  { name: 'Soins personnels', iconKey: 'care', color: '#F783AC', sortOrder: 6 },
  { name: 'Transport', iconKey: 'transport', color: '#15AABF', sortOrder: 7 },
  { name: 'Santé', iconKey: 'health', color: '#FA5252', sortOrder: 8 },
  { name: 'Autre', iconKey: 'other', color: '#868E96', sortOrder: 9 },
];

function toAnnualCents(amountCents: number, recurrence: 'monthly' | 'annual'): number {
  return recurrence === 'monthly' ? amountCents * 12 : amountCents;
}

function toMonthlyCents(amountCents: number, recurrence: 'monthly' | 'annual'): number {
  return recurrence === 'annual' ? Math.round(amountCents / 12) : amountCents;
}

export function ensureDefaultCategories(): void {
  const existing = db.select({ id: budgetCategories.id }).from(budgetCategories).limit(1).get();
  if (existing) {
    return;
  }
  for (const cat of DEFAULT_CATEGORIES) {
    db.insert(budgetCategories).values(cat).run();
  }
}

function monthToDTO(row: typeof budgetMonths.$inferSelect): BudgetMonthDTO {
  return {
    id: row.id,
    year: row.year,
    month: row.month,
    source: row.source,
    notes: row.notes,
  };
}

function lineToDTO(line: typeof budgetLines.$inferSelect, displayCurrency: Currency): BudgetLineDTO {
  const inDisplay = convert(line.amountCents, line.currency, displayCurrency);
  return {
    id: line.id,
    categoryId: line.categoryId,
    monthId: line.monthId ?? null,
    label: line.label,
    amountCents: line.amountCents,
    currency: line.currency,
    recurrence: line.recurrence,
    notes: line.notes,
    monthlyAmountCents: toMonthlyCents(inDisplay, line.recurrence),
    annualAmountCents: toAnnualCents(inDisplay, line.recurrence),
  };
}

function getMonthRow(monthId: number): typeof budgetMonths.$inferSelect {
  const row = db.select().from(budgetMonths).where(eq(budgetMonths.id, monthId)).get();
  if (!row) {
    throw AppError.notFound('Budget month not found');
  }
  return row;
}

export function listBudgetMonths(): BudgetMonthDTO[] {
  return db
    .select()
    .from(budgetMonths)
    .orderBy(desc(budgetMonths.year), desc(budgetMonths.month))
    .all()
    .map(monthToDTO);
}

export function createBudgetMonth(input: CreateBudgetMonthInput): BudgetMonthDTO {
  if (input.month < 1 || input.month > 12) {
    throw AppError.badRequest('Month must be between 1 and 12');
  }
  const existing = db
    .select()
    .from(budgetMonths)
    .where(and(eq(budgetMonths.year, input.year), eq(budgetMonths.month, input.month)))
    .get();
  if (existing) {
    return monthToDTO(existing);
  }
  const row = db
    .insert(budgetMonths)
    .values({
      year: input.year,
      month: input.month,
      source: 'manual',
      notes: input.notes ?? null,
    })
    .returning()
    .get();
  return monthToDTO(row);
}

/** Get or create a month budget, optionally marking source as statement. */
export function ensureBudgetMonth(
  year: number,
  month: number,
  source: 'manual' | 'statement' = 'manual',
): BudgetMonthDTO {
  if (month < 1 || month > 12) {
    throw AppError.badRequest('Month must be between 1 and 12');
  }
  const existing = db
    .select()
    .from(budgetMonths)
    .where(and(eq(budgetMonths.year, year), eq(budgetMonths.month, month)))
    .get();
  if (existing) {
    if (source === 'statement' && existing.source !== 'statement') {
      const updated = db
        .update(budgetMonths)
        .set({ source: 'statement', updatedAt: new Date() })
        .where(eq(budgetMonths.id, existing.id))
        .returning()
        .get();
      return monthToDTO(updated);
    }
    return monthToDTO(existing);
  }
  const row = db
    .insert(budgetMonths)
    .values({ year, month, source, notes: null })
    .returning()
    .get();
  return monthToDTO(row);
}

export function deleteBudgetMonth(id: number): void {
  getMonthRow(id);
  db.delete(budgetMonths).where(eq(budgetMonths.id, id)).run();
}

/**
 * @param monthId null/undefined = recurring plan (feeds financial projections).
 */
export function getBudget(monthId?: number | null): BudgetDTO {
  ensureDefaultCategories();
  const displayCurrency = getDisplayCurrency();
  const month = monthId != null ? monthToDTO(getMonthRow(monthId)) : null;

  const categories = db
    .select()
    .from(budgetCategories)
    .where(eq(budgetCategories.archived, false))
    .orderBy(asc(budgetCategories.sortOrder))
    .all();

  const lines =
    monthId != null
      ? db.select().from(budgetLines).where(eq(budgetLines.monthId, monthId)).all()
      : db.select().from(budgetLines).where(isNull(budgetLines.monthId)).all();

  const categoryDtos: BudgetCategoryDTO[] = categories.map((cat) => {
    const catLines = lines.filter((l) => l.categoryId === cat.id).map((l) => lineToDTO(l, displayCurrency));
    const monthlyTotalCents = catLines.reduce((sum, l) => sum + l.monthlyAmountCents, 0);
    const annualTotalCents = catLines.reduce((sum, l) => sum + l.annualAmountCents, 0);
    return {
      id: cat.id,
      name: cat.name,
      iconKey: cat.iconKey,
      color: cat.color,
      sortOrder: cat.sortOrder,
      lines: catLines,
      monthlyTotalCents,
      annualTotalCents,
      pctOfTotal: 0,
    };
  });

  const monthlyTotalCents = categoryDtos.reduce((sum, c) => sum + c.monthlyTotalCents, 0);
  const annualTotalCents = categoryDtos.reduce((sum, c) => sum + c.annualTotalCents, 0);

  for (const cat of categoryDtos) {
    cat.pctOfTotal = monthlyTotalCents > 0 ? cat.monthlyTotalCents / monthlyTotalCents : 0;
  }

  return { displayCurrency, month, categories: categoryDtos, monthlyTotalCents, annualTotalCents };
}

/** Annual spending from the recurring plan — used when seeding a financial plan. */
export function getAnnualSpendingCents(): number {
  return getBudget(null).annualTotalCents;
}

/**
 * Average spending across all calendar months (each month weighted equally).
 * `monthlyTotalCents` is the mean monthly spend; `annualTotalCents` is that mean × 12.
 * Category lines are omitted (totals only) — this is a summary view.
 */
export function getBudgetAveragedAcrossMonths(): BudgetDTO {
  ensureDefaultCategories();
  const displayCurrency = getDisplayCurrency();
  const months = listBudgetMonths();
  if (months.length === 0) {
    return getBudget(null);
  }

  const monthBudgets = months.map((m) => getBudget(m.id));
  const n = monthBudgets.length;

  const categories = db
    .select()
    .from(budgetCategories)
    .where(eq(budgetCategories.archived, false))
    .orderBy(asc(budgetCategories.sortOrder))
    .all();

  const categoryDtos: BudgetCategoryDTO[] = categories.map((cat) => {
    const monthlyTotalCents = Math.round(
      monthBudgets.reduce((sum, b) => {
        const match = b.categories.find((c) => c.id === cat.id);
        return sum + (match?.monthlyTotalCents ?? 0);
      }, 0) / n,
    );
    return {
      id: cat.id,
      name: cat.name,
      iconKey: cat.iconKey,
      color: cat.color,
      sortOrder: cat.sortOrder,
      lines: [],
      monthlyTotalCents,
      annualTotalCents: monthlyTotalCents * 12,
      pctOfTotal: 0,
    };
  });

  const monthlyTotalCents = categoryDtos.reduce((sum, c) => sum + c.monthlyTotalCents, 0);
  const annualTotalCents = monthlyTotalCents * 12;

  for (const cat of categoryDtos) {
    cat.pctOfTotal = monthlyTotalCents > 0 ? cat.monthlyTotalCents / monthlyTotalCents : 0;
  }

  return {
    displayCurrency,
    month: null,
    categories: categoryDtos,
    monthlyTotalCents,
    annualTotalCents,
  };
}

export function listCategories(): Array<{ id: number; name: string; iconKey: BudgetIconKey }> {
  ensureDefaultCategories();
  return db
    .select({
      id: budgetCategories.id,
      name: budgetCategories.name,
      iconKey: budgetCategories.iconKey,
    })
    .from(budgetCategories)
    .where(eq(budgetCategories.archived, false))
    .orderBy(asc(budgetCategories.sortOrder))
    .all();
}

export function createCategory(input: CreateBudgetCategoryInput): BudgetCategoryDTO {
  ensureDefaultCategories();
  const existingSorts = db
    .select({ sortOrder: budgetCategories.sortOrder })
    .from(budgetCategories)
    .orderBy(asc(budgetCategories.sortOrder))
    .all();
  const maxSort = existingSorts.length > 0 ? existingSorts[existingSorts.length - 1]!.sortOrder : -1;

  const row = db
    .insert(budgetCategories)
    .values({
      name: input.name,
      iconKey: input.iconKey ?? 'other',
      color: input.color ?? '#868E96',
      sortOrder: maxSort + 1,
    })
    .returning()
    .get();

  return {
    id: row.id,
    name: row.name,
    iconKey: row.iconKey,
    color: row.color,
    sortOrder: row.sortOrder,
    lines: [],
    monthlyTotalCents: 0,
    annualTotalCents: 0,
    pctOfTotal: 0,
  };
}

export function updateCategory(id: number, input: UpdateBudgetCategoryInput): BudgetCategoryDTO {
  const existing = db.select().from(budgetCategories).where(eq(budgetCategories.id, id)).get();
  if (!existing || existing.archived) {
    throw AppError.notFound('Budget category not found');
  }
  db.update(budgetCategories)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(budgetCategories.id, id))
    .run();
  const budget = getBudget(null);
  const cat = budget.categories.find((c) => c.id === id);
  if (!cat) {
    throw AppError.notFound('Budget category not found');
  }
  return cat;
}

export function deleteCategory(id: number): void {
  const existing = db.select().from(budgetCategories).where(eq(budgetCategories.id, id)).get();
  if (!existing) {
    throw AppError.notFound('Budget category not found');
  }
  db.update(budgetCategories)
    .set({ archived: true, updatedAt: new Date() })
    .where(eq(budgetCategories.id, id))
    .run();
}

export function createLine(input: CreateBudgetLineInput): BudgetLineDTO {
  const category = db.select().from(budgetCategories).where(eq(budgetCategories.id, input.categoryId)).get();
  if (!category || category.archived) {
    throw AppError.notFound('Budget category not found');
  }
  const monthId = input.monthId ?? null;
  if (monthId != null) {
    getMonthRow(monthId);
  }
  const recurrence = monthId != null ? 'monthly' : (input.recurrence ?? 'monthly');
  const row = db
    .insert(budgetLines)
    .values({
      categoryId: input.categoryId,
      monthId,
      label: input.label ?? null,
      amountCents: input.amountCents,
      currency: input.currency,
      recurrence,
      notes: input.notes ?? null,
    })
    .returning()
    .get();
  return lineToDTO(row, getDisplayCurrency());
}

export function updateLine(id: number, input: UpdateBudgetLineInput): BudgetLineDTO {
  const existing = db.select().from(budgetLines).where(eq(budgetLines.id, id)).get();
  if (!existing) {
    throw AppError.notFound('Budget line not found');
  }
  if (input.categoryId != null) {
    const category = db.select().from(budgetCategories).where(eq(budgetCategories.id, input.categoryId)).get();
    if (!category || category.archived) {
      throw AppError.notFound('Budget category not found');
    }
  }
  const patch = { ...input } as UpdateBudgetLineInput & { recurrence?: 'monthly' | 'annual' };
  if (existing.monthId != null) {
    patch.recurrence = 'monthly';
  }
  const row = db
    .update(budgetLines)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(budgetLines.id, id))
    .returning()
    .get();
  if (input.categoryId != null && input.categoryId !== existing.categoryId) {
    learnCategoryFromLabel(row.label ?? existing.label ?? '', input.categoryId);
  }
  return lineToDTO(row, getDisplayCurrency());
}

export function deleteLine(id: number): void {
  const existing = db.select().from(budgetLines).where(eq(budgetLines.id, id)).get();
  if (!existing) {
    throw AppError.notFound('Budget line not found');
  }
  db.delete(budgetLines).where(eq(budgetLines.id, id)).run();
}

/**
 * Replace all lines for a calendar month with aggregated statement expenses.
 * Does not touch the recurring plan (month_id IS NULL).
 */
export function applyBudgetStatement(input: ApplyBudgetStatementInput): ApplyBudgetStatementResultDTO {
  ensureDefaultCategories();
  const month = ensureBudgetMonth(input.year, input.month, 'statement');

  const included = input.transactions.filter((t) => t.include !== false && t.amountCents > 0);
  if (included.length === 0) {
    throw AppError.badRequest('No transactions to apply');
  }

  // Aggregate by category + normalized label; remember user category choices.
  const buckets = new Map<string, { categoryId: number; label: string; amountCents: number; currency: Currency }>();
  for (const tx of included) {
    const category = db.select().from(budgetCategories).where(eq(budgetCategories.id, tx.categoryId)).get();
    if (!category || category.archived) {
      throw AppError.badRequest(`Unknown category ${tx.categoryId}`);
    }
    const label = tx.label.trim() || category.name;
    learnCategoryFromLabel(label, tx.categoryId);
    const key = `${tx.categoryId}::${label.toLowerCase()}`;
    const currency = tx.currency || input.currency;
    const prev = buckets.get(key);
    if (prev) {
      prev.amountCents += tx.amountCents;
    } else {
      buckets.set(key, {
        categoryId: tx.categoryId,
        label,
        amountCents: tx.amountCents,
        currency,
      });
    }
  }

  db.delete(budgetLines).where(eq(budgetLines.monthId, month.id)).run();

  let totalCents = 0;
  for (const bucket of buckets.values()) {
    db.insert(budgetLines)
      .values({
        categoryId: bucket.categoryId,
        monthId: month.id,
        label: bucket.label,
        amountCents: bucket.amountCents,
        currency: bucket.currency,
        recurrence: 'monthly',
        notes: null,
      })
      .run();
    totalCents += convert(bucket.amountCents, bucket.currency, getDisplayCurrency());
  }

  return { month, lineCount: buckets.size, totalCents };
}
