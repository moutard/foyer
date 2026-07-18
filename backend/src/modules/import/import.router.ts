import { Router } from 'express';
import { z } from 'zod';
import { ASSET_KINDS, CURRENCIES, type CreateAssetInput } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import { analyzeStatement } from './import.service';
import { createAsset } from '../assets/assets.service';

export const importRouter = Router();
importRouter.use(requireAuth);

const analyzeSchema = z.object({ fileBase64: z.string().min(1) });

importRouter.post(
  '/analyze',
  asyncHandler(async (req, res) => {
    const { fileBase64 } = analyzeSchema.parse(req.body);
    const proposals = await analyzeStatement(fileBase64);
    res.json({ proposals });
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
  notes: z.string().nullish(),
  owners: z.array(ownerSchema),
});

const createSchema = z.object({ assets: z.array(createAssetSchema).min(1) });

importRouter.post(
  '/create',
  asyncHandler(async (req, res) => {
    const { assets } = createSchema.parse(req.body);
    for (const asset of assets) {
      createAsset(asset as CreateAssetInput);
    }
    res.status(201).json({ created: assets.length });
  }),
);
