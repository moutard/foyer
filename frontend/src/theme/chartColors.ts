import type { AssetKind } from '@finance/shared';

/** Fixed-order categorical palette (validated for CVD-safe adjacent contrast). */
export const CATEGORICAL_COLORS = [
  '#2a78d6', // blue
  '#1baf7a', // aqua
  '#eda100', // yellow
  '#008300', // green
  '#4a3aa7', // violet
  '#e34948', // red
  '#e87ba4', // magenta
  '#eb6834', // orange
] as const;

export const ASSET_KIND_COLORS: Record<AssetKind, string> = {
  real_estate: CATEGORICAL_COLORS[0],
  investment_account: CATEGORICAL_COLORS[1],
  cash: CATEGORICAL_COLORS[2],
  crypto: CATEGORICAL_COLORS[3],
  startup_equity: CATEGORICAL_COLORS[4],
  pension: CATEGORICAL_COLORS[5],
  other: CATEGORICAL_COLORS[6],
};

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  real_estate: 'Immobilier',
  investment_account: "Compte d'investissement",
  cash: 'Épargne / Cash',
  crypto: 'Crypto',
  startup_equity: 'Startup',
  pension: 'Retraite',
  other: 'Autre',
};

/** Single-hue sequential ramp used for the net worth line chart. */
export const SEQUENTIAL_BLUE = '#2a78d6';

export const SUCCESS_COLOR = '#006300';
export const DANGER_COLOR = '#d03b3b';
