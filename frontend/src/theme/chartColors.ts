import type { AssetKind } from '@finance/shared';
import { ACTIVE } from './brand';

/** Fixed-order categorical palette (CVD-safe), from the active brand. */
export const CATEGORICAL_COLORS = ACTIVE.categorical;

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

// --- Brand palette (derived from the active brand) ---------------------------
export const BRAND_PRIMARY = ACTIVE.primary;
export const BRAND_ACCENT = ACTIVE.accent;
export const BRAND_DEEP = ACTIVE.wordmark;
export const BRAND_CREAM = ACTIVE.bgLayout;
export const BRAND_SURFACE = ACTIVE.bgContainer;
export const BRAND_BUBBLE = ACTIVE.bubble;

/** Single-hue sequential ramp used for the net worth / value line charts. */
export const SEQUENTIAL_BRAND = ACTIVE.sequential;

export const SUCCESS_COLOR = ACTIVE.success;
export const DANGER_COLOR = ACTIVE.danger;

/** Chart axis/label ink and gridlines, tuned to the brand's surface. */
export const CHART_INK = ACTIVE.chartInk;
export const CHART_GRID = ACTIVE.chartGrid;
export const IS_DARK = ACTIVE.dark;
