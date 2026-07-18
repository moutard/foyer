import { Router } from 'express';
import { z } from 'zod';
import type {
  BudgetIconKey,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  Currency,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { BUDGET_ICON_KEYS, CURRENCIES } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as budgetService from './budget.service';

export const budgetRouter = Router();
budgetRouter.use(requireAuth);

const iconSchema = z.enum(BUDGET_ICON_KEYS as [BudgetIconKey, ...BudgetIconKey[]]);
const currencySchema = z.enum(CURRENCIES as [Currency, ...Currency[]]);

budgetRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(budgetService.getBudget());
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
