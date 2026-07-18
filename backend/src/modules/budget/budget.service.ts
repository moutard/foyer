import { asc, eq } from 'drizzle-orm';
import type {
  BudgetCategoryDTO,
  BudgetDTO,
  BudgetIconKey,
  BudgetLineDTO,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  Currency,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { db } from '../../db/client';
import { budgetCategories, budgetLines } from '../../db/schema';
import { AppError } from '../../utils/AppError';
import { convert } from '../../utils/currency';
import { getDisplayCurrency } from '../settings/settings.service';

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

function ensureDefaultCategories(): void {
  const existing = db.select({ id: budgetCategories.id }).from(budgetCategories).limit(1).get();
  if (existing) {
    return;
  }
  for (const cat of DEFAULT_CATEGORIES) {
    db.insert(budgetCategories).values(cat).run();
  }
}

function lineToDTO(line: typeof budgetLines.$inferSelect, displayCurrency: Currency): BudgetLineDTO {
  const inDisplay = convert(line.amountCents, line.currency, displayCurrency);
  return {
    id: line.id,
    categoryId: line.categoryId,
    label: line.label,
    amountCents: line.amountCents,
    currency: line.currency,
    recurrence: line.recurrence,
    notes: line.notes,
    monthlyAmountCents: toMonthlyCents(inDisplay, line.recurrence),
    annualAmountCents: toAnnualCents(inDisplay, line.recurrence),
  };
}

export function getBudget(): BudgetDTO {
  ensureDefaultCategories();
  const displayCurrency = getDisplayCurrency();
  const categories = db
    .select()
    .from(budgetCategories)
    .where(eq(budgetCategories.archived, false))
    .orderBy(asc(budgetCategories.sortOrder))
    .all();
  const lines = db.select().from(budgetLines).all();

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

  return { displayCurrency, categories: categoryDtos, monthlyTotalCents, annualTotalCents };
}

/** Annual spending in display currency — used when seeding a plan. */
export function getAnnualSpendingCents(): number {
  return getBudget().annualTotalCents;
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
  const budget = getBudget();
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
  const row = db
    .insert(budgetLines)
    .values({
      categoryId: input.categoryId,
      label: input.label ?? null,
      amountCents: input.amountCents,
      currency: input.currency,
      recurrence: input.recurrence ?? 'monthly',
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
  const row = db
    .update(budgetLines)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(budgetLines.id, id))
    .returning()
    .get();
  return lineToDTO(row, getDisplayCurrency());
}

export function deleteLine(id: number): void {
  const existing = db.select().from(budgetLines).where(eq(budgetLines.id, id)).get();
  if (!existing) {
    throw AppError.notFound('Budget line not found');
  }
  db.delete(budgetLines).where(eq(budgetLines.id, id)).run();
}
