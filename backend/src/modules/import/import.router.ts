import { Router } from 'express';
import { z } from 'zod';
import { ASSET_KINDS, CURRENCIES, type CreateAssetInput } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import { analyzeStatement, createImportedAssets } from './import.service';

export const importRouter = Router();
importRouter.use(requireAuth);

const analyzeSchema = z.object({ fileBase64: z.string().min(1) });

importRouter.post(
  '/analyze',
  asyncHandler(async (req, res) => {
    const { fileBase64 } = analyzeSchema.parse(req.body);
    res.json(await analyzeStatement(fileBase64));
  }),
);

const ownerSchema = z.object({
  familyMemberId: z.number().int().positive(),
  ownershipBps: z.number().int().min(1).max(10000),
});

const createAssetSchema = z.object({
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

const createSchema = z.object({
  asOfDate: z.string().nullish(),
  assets: z.array(createAssetSchema).min(1),
});

importRouter.post(
  '/create',
  asyncHandler(async (req, res) => {
    const { asOfDate, assets } = createSchema.parse(req.body);
    res.status(201).json(createImportedAssets(asOfDate, assets as CreateAssetInput[]));
  }),
);
