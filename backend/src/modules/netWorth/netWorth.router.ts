import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as netWorthService from './netWorth.service';

export const netWorthRouter = Router();
netWorthRouter.use(requireAuth);

netWorthRouter.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    res.json(netWorthService.getNetWorthSummary());
  }),
);

netWorthRouter.get(
  '/history',
  asyncHandler(async (req, res) => {
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    res.json(netWorthService.getNetWorthHistory(from, to));
  }),
);
