import type { AssetKind } from '@finance/shared';

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  real_estate: 'Immobilier',
  investment_account: "Compte d'investissement",
  cash: 'Épargne / Cash',
  crypto: 'Crypto',
  startup_equity: 'Startup',
  pension: 'Retraite',
  other: 'Autre',
};
