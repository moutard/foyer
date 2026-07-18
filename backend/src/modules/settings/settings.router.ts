import { Router } from 'express';
import { z } from 'zod';
import { CURRENCIES, type UpdateSettingsInput } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as settingsService from './settings.service';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const updateSchema = z.object({
  displayCurrency: z.enum(CURRENCIES as [string, ...string[]]).optional(),
});

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(settingsService.getSettings());
  }),
);

settingsRouter.patch(
  '/',
  asyncHandler(async (req, res) => {
    const input = updateSchema.parse(req.body);
    res.json(settingsService.updateSettings(input as UpdateSettingsInput));
  }),
);
