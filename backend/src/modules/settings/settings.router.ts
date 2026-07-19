import { Router } from 'express';
import { z } from 'zod';
import { CURRENCIES, type UpdateSettingsInput } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as settingsService from './settings.service';
import { getDatabaseInfo, prepareTargetPath, resetDatabaseLocation, saveDbPath } from '../../db/location';
import { backupTo, reopenDatabase } from '../../db/client';
import { pickPath } from './filePicker';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const updateSchema = z.object({
  displayCurrency: z.enum(CURRENCIES as [string, ...string[]]).optional(),
  onboardingCompleted: z.literal(true).optional(),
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

settingsRouter.post(
  '/onboarding/complete',
  asyncHandler(async (_req, res) => {
    res.json(settingsService.completeOnboarding());
  }),
);

// --- Database location (for syncing via Dropbox/iCloud/Drive) ---------------

settingsRouter.get(
  '/database',
  asyncHandler(async (_req, res) => {
    res.json(getDatabaseInfo());
  }),
);

settingsRouter.post(
  '/database/browse',
  asyncHandler(async (req, res) => {
    const { mode } = z.object({ mode: z.enum(['folder', 'file']) }).parse(req.body);
    res.json({ path: await pickPath(mode) });
  }),
);

const dbLocationSchema = z.object({ path: z.string().min(1) });

settingsRouter.put(
  '/database',
  asyncHandler(async (req, res) => {
    const { path } = dbLocationSchema.parse(req.body);
    const target = prepareTargetPath(path);
    // New location → seed it with a consistent snapshot of the current DB.
    // Existing location (e.g. a synced file from another machine) → use as-is.
    if (!target.exists) {
      await backupTo(target.path);
    }
    saveDbPath(target.path);
    reopenDatabase(target.path); // apply immediately, no restart needed
    res.json(getDatabaseInfo());
  }),
);

settingsRouter.delete(
  '/database',
  asyncHandler(async (_req, res) => {
    const { path } = resetDatabaseLocation();
    reopenDatabase(path);
    res.json(getDatabaseInfo());
  }),
);
