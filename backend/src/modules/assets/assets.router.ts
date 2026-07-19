import { Router } from 'express';
import { z } from 'zod';
import { ASSET_KINDS, CURRENCIES } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as assetsService from './assets.service';

export const assetsRouter = Router();
assetsRouter.use(requireAuth);

const ownerSchema = z.object({
  familyMemberId: z.number().int().positive(),
  ownershipBps: z.number().int().min(1).max(10000),
});

const createSchema = z.object({
  name: z.string().min(1),
  kind: z.enum(ASSET_KINDS as [string, ...string[]]),
  valuationType: z.enum(['quantity', 'direct']),
  currency: z.enum(CURRENCIES as [string, ...string[]]),
  quantity: z.string().nullish(),
  unitPriceCents: z.number().int().nullish(),
  currentValueCents: z.number().int().nullish(),
  envelope: z.string().nullish(),
  isin: z.string().nullish(),
  notes: z.string().nullish(),
  owners: z.array(ownerSchema),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  quantity: z.string().nullish(),
  unitPriceCents: z.number().int().nullish(),
  currentValueCents: z.number().int().nullish(),
  envelope: z.string().nullish(),
  isin: z.string().nullish(),
  notes: z.string().nullish(),
  owners: z.array(ownerSchema).optional(),
});

assetsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeArchived = req.query.includeArchived === 'true';
    res.json(assetsService.listAssets(includeArchived));
  }),
);

assetsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body);
    res.status(201).json(assetsService.createAsset(input as Parameters<typeof assetsService.createAsset>[0]));
  }),
);

assetsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(assetsService.getAsset(Number(req.params.id)));
  }),
);

assetsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const input = updateSchema.parse(req.body);
    res.json(assetsService.updateAsset(Number(req.params.id), input));
  }),
);

assetsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    assetsService.archiveAsset(Number(req.params.id));
    res.status(204).send();
  }),
);

assetsRouter.get(
  '/:id/history',
  asyncHandler(async (req, res) => {
    res.json(assetsService.getAssetHistory(Number(req.params.id)));
  }),
);
