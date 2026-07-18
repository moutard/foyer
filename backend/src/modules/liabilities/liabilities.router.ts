import { Router } from 'express';
import { z } from 'zod';
import { CURRENCIES, type CreateLiabilityInput } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as liabilitiesService from './liabilities.service';

export const liabilitiesRouter = Router();
liabilitiesRouter.use(requireAuth);

const createSchema = z.object({
  name: z.string().min(1),
  kind: z.enum(['mortgage', 'other']),
  currency: z.enum(CURRENCIES as [string, ...string[]]),
  currentBalanceCents: z.number().int().min(0),
  originalAmountCents: z.number().int().min(0).nullish(),
  interestRateBps: z.number().int().min(0).nullish(),
  startDate: z.string().nullish(),
  termMonths: z.number().int().min(0).nullish(),
  linkedAssetId: z.number().int().positive().nullish(),
  notes: z.string().nullish(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  currentBalanceCents: z.number().int().min(0).optional(),
  originalAmountCents: z.number().int().min(0).nullish(),
  interestRateBps: z.number().int().min(0).nullish(),
  startDate: z.string().nullish(),
  termMonths: z.number().int().min(0).nullish(),
  linkedAssetId: z.number().int().positive().nullish(),
  notes: z.string().nullish(),
});

liabilitiesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(liabilitiesService.listLiabilities());
  }),
);

liabilitiesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body);
    res.status(201).json(liabilitiesService.createLiability(input as CreateLiabilityInput));
  }),
);

liabilitiesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(liabilitiesService.getLiability(Number(req.params.id)));
  }),
);

liabilitiesRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const input = updateSchema.parse(req.body);
    res.json(liabilitiesService.updateLiability(Number(req.params.id), input));
  }),
);

liabilitiesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    liabilitiesService.deleteLiability(Number(req.params.id));
    res.status(204).send();
  }),
);

liabilitiesRouter.get(
  '/:id/history',
  asyncHandler(async (req, res) => {
    res.json(liabilitiesService.getLiabilityHistory(Number(req.params.id)));
  }),
);

liabilitiesRouter.get(
  '/:id/amortization',
  asyncHandler(async (req, res) => {
    res.json(liabilitiesService.getLiabilityAmortization(Number(req.params.id)));
  }),
);
