import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as exchangeRatesService from './exchangeRates.service';

export const exchangeRatesRouter = Router();
exchangeRatesRouter.use(requireAuth);

exchangeRatesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(exchangeRatesService.listExchangeRates());
  }),
);

exchangeRatesRouter.post(
  '/refresh',
  asyncHandler(async (_req, res) => {
    const updated = await exchangeRatesService.refreshExchangeRates();
    res.json({ updated });
  }),
);
