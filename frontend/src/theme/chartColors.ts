import { useMemo } from 'react';
import type { AssetKind } from '@finance/shared';
import type { Brand } from './brand';
import { useBrand } from './useBrand';

/** Fixed-order categorical palette (CVD-safe), from the active brand. */
export function categoricalColors(brand: Brand): Brand['categorical'] {
  return brand.categorical;
}

export function assetKindColors(brand: Brand): Record<AssetKind, string> {
  const colors = brand.categorical;
  return {
    real_estate: colors[0],
    investment_account: colors[1],
    cash: colors[2],
    crypto: colors[3],
    startup_equity: colors[4],
    pension: colors[5],
    other: colors[6],
  };
}

export function chartPalette(brand: Brand) {
  return {
    primary: brand.primary,
    accent: brand.accent,
    wordmark: brand.wordmark,
    bgLayout: brand.bgLayout,
    bgContainer: brand.bgContainer,
    bubble: brand.bubble,
    sequential: brand.sequential,
    success: brand.success,
    danger: brand.danger,
    chartInk: brand.chartInk,
    chartGrid: brand.chartGrid,
    dark: brand.dark,
    categorical: brand.categorical,
    assetKind: assetKindColors(brand),
  };
}

export type ChartPalette = ReturnType<typeof chartPalette>;

export function useChartPalette(): ChartPalette {
  const brand = useBrand();
  return useMemo(() => chartPalette(brand), [brand]);
}
