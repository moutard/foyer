import { Router } from 'express';
import { z } from 'zod';
import type {
  ApplyBudgetStatementInput,
  BudgetIconKey,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  CreateBudgetMonthInput,
  Currency,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { BUDGET_ICON_KEYS, CURRENCIES } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import { analyzeBudgetStatement } from './budget-import.service';
import * as budgetService from './budget.service';

export const budgetRouter = Router();
budgetRouter.use(requireAuth);

const iconSchema = z.enum(BUDGET_ICON_KEYS as [BudgetIconKey, ...BudgetIconKey[]]);
const currencySchema = z.enum(CURRENCIES as [Currency, ...Currency[]]);

budgetRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const raw = req.query.monthId;
    const monthId =
      raw === undefined || raw === '' || raw === 'plan' || raw === 'null'
        ? null
        : Number(raw);
    if (monthId != null && (!Number.isInteger(monthId) || monthId <= 0)) {
      res.status(400).json({ error: 'Invalid monthId' });
      return;
    }
    res.json(budgetService.getBudget(monthId));
  }),
);

budgetRouter.get(
  '/average',
  asyncHandler(async (_req, res) => {
    res.json(budgetService.getBudgetAveragedAcrossMonths());
  }),
);

budgetRouter.get(
  '/months',
  asyncHandler(async (_req, res) => {
    res.json(budgetService.listBudgetMonths());
  }),
);

const createMonthSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  notes: z.string().nullish(),
});

budgetRouter.post(
  '/months',
  asyncHandler(async (req, res) => {
    const input = createMonthSchema.parse(req.body) as CreateBudgetMonthInput;
    res.status(201).json(budgetService.createBudgetMonth(input));
  }),
);

budgetRouter.delete(
  '/months/:id',
  asyncHandler(async (req, res) => {
    budgetService.deleteBudgetMonth(Number(req.params.id));
    res.status(204).send();
  }),
);

const analyzeSchema = z.object({ fileBase64: z.string().min(1) });

budgetRouter.post(
  '/import/analyze',
  asyncHandler(async (req, res) => {
    const { fileBase64 } = analyzeSchema.parse(req.body);
    res.json(await analyzeBudgetStatement(fileBase64));
  }),
);

const applySchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  currency: currencySchema,
  transactions: z
    .array(
      z.object({
        label: z.string().min(1),
        amountCents: z.number().int().positive(),
        currency: currencySchema,
        categoryId: z.number().int().positive(),
        include: z.boolean().optional(),
      }),
    )
    .min(1),
});

budgetRouter.post(
  '/import/apply',
  asyncHandler(async (req, res) => {
    const input = applySchema.parse(req.body) as ApplyBudgetStatementInput;
    res.status(201).json(budgetService.applyBudgetStatement(input));
  }),
);

const createCategorySchema = z.object({
  name: z.string().min(1),
  iconKey: iconSchema.optional(),
  color: z.string().min(1).optional(),
});

budgetRouter.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const input = createCategorySchema.parse(req.body) as CreateBudgetCategoryInput;
    res.status(201).json(budgetService.createCategory(input));
  }),
);

const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  iconKey: iconSchema.optional(),
  color: z.string().min(1).optional(),
  sortOrder: z.number().int().optional(),
});

budgetRouter.patch(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const input = updateCategorySchema.parse(req.body) as UpdateBudgetCategoryInput;
    res.json(budgetService.updateCategory(Number(req.params.id), input));
  }),
);

budgetRouter.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    budgetService.deleteCategory(Number(req.params.id));
    res.status(204).send();
  }),
);

const createLineSchema = z.object({
  categoryId: z.number().int().positive(),
  monthId: z.number().int().positive().nullish(),
  label: z.string().nullish(),
  amountCents: z.number().int().nonnegative(),
  currency: currencySchema,
  recurrence: z.enum(['monthly', 'annual']).optional(),
  notes: z.string().nullish(),
});

budgetRouter.post(
  '/lines',
  asyncHandler(async (req, res) => {
    const input = createLineSchema.parse(req.body) as CreateBudgetLineInput;
    res.status(201).json(budgetService.createLine(input));
  }),
);

const updateLineSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  label: z.string().nullish(),
  amountCents: z.number().int().nonnegative().optional(),
  currency: currencySchema.optional(),
  recurrence: z.enum(['monthly', 'annual']).optional(),
  notes: z.string().nullish(),
});

budgetRouter.patch(
  '/lines/:id',
  asyncHandler(async (req, res) => {
    const input = updateLineSchema.parse(req.body) as UpdateBudgetLineInput;
    res.json(budgetService.updateLine(Number(req.params.id), input));
  }),
);

budgetRouter.delete(
  '/lines/:id',
  asyncHandler(async (req, res) => {
    budgetService.deleteLine(Number(req.params.id));
    res.status(204).send();
  }),
);
