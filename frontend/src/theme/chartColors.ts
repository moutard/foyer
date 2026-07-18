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

// --- Foyer brand palette -----------------------------------------------------
/** Primary brand colour (terracotta) — buttons, nav, links, sequential charts. */
export const BRAND_PRIMARY = '#c0543a';
/** Warm accent (ochre) — hearth glow; used for highlights. */
export const BRAND_ACCENT = '#d99a2b';
/** Deep "burnt earth" tone — wordmark, headings on light surfaces. */
export const BRAND_DEEP = '#3a241c';
/** Warm surfaces. */
export const BRAND_CREAM = '#f4ece1';
export const BRAND_SURFACE = '#fffdf9';

/** Single-hue sequential ramp used for the net worth / value line charts. */
export const SEQUENTIAL_BRAND = BRAND_PRIMARY;

export const SUCCESS_COLOR = '#3d7a2f';
export const DANGER_COLOR = '#c0392b';
