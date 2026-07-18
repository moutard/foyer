import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { authRouter } from './modules/auth/auth.router';
import { familyMembersRouter } from './modules/familyMembers/familyMembers.router';
import { assetsRouter } from './modules/assets/assets.router';
import { liabilitiesRouter } from './modules/liabilities/liabilities.router';
import { exchangeRatesRouter } from './modules/exchangeRates/exchangeRates.router';
import { netWorthRouter } from './modules/netWorth/netWorth.router';
import { settingsRouter } from './modules/settings/settings.router';
import { assistantRouter } from './modules/assistant/assistant.router';
import { importRouter } from './modules/import/import.router';
import { budgetRouter } from './modules/budget/budget.router';
import { planRouter } from './modules/plan/plan.router';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  // Raised limit so base64-encoded PDFs (statement import) fit in the JSON body.
  app.use(express.json({ limit: '25mb' }));
  app.use(cookieParser());
  if (process.env.NODE_ENV !== 'production') {
    app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
  }

  app.use('/api/auth', authRouter);
  app.use('/api/family-members', familyMembersRouter);
  app.use('/api/assets', assetsRouter);
  app.use('/api/liabilities', liabilitiesRouter);
  app.use('/api/exchange-rates', exchangeRatesRouter);
  app.use('/api/net-worth', netWorthRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/assistant', assistantRouter);
  app.use('/api/import', importRouter);
  app.use('/api/budget', budgetRouter);
  app.use('/api/plan', planRouter);

  if (process.env.NODE_ENV === 'production') {
    const frontendDist = path.join(__dirname, '../../frontend/dist');
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
