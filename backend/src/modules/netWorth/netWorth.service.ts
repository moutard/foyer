import { eq } from 'drizzle-orm';
import type {
  AssetKind,
  NetWorthByTypeDTO,
  NetWorthHistoryPointDTO,
  NetWorthSummaryDTO,
} from '@finance/shared';
import { db } from '../../db/client';
import { assetValueHistory, assets, liabilities, liabilityBalanceHistory } from '../../db/schema';
import { convert } from '../../utils/currency';
import { getDisplayCurrency } from '../settings/settings.service';
import { listAssets } from '../assets/assets.service';

function getLiabilityAllTimeChangeCents(liabilityId: number, currentBalanceCents: number): number {
  const first = db
    .select()
    .from(liabilityBalanceHistory)
    .where(eq(liabilityBalanceHistory.liabilityId, liabilityId))
    .orderBy(liabilityBalanceHistory.recordedAt)
    .limit(1)
    .get();
  if (!first) {
    return 0;
  }
  return currentBalanceCents - first.balanceCents;
}

export function getNetWorthSummary(): NetWorthSummaryDTO {
  const displayCurrency = getDisplayCurrency();
  const activeAssets = listAssets(false);
  const allLiabilities = db.select().from(liabilities).all();

  const totalAssetsCents = activeAssets.reduce((sum, a) => sum + a.valueInDisplayCurrencyCents, 0);
  const totalLiabilitiesCents = allLiabilities.reduce(
    (sum, l) => sum + convert(l.currentBalanceCents, l.currency, displayCurrency),
    0,
  );
  const totalNetWorthCents = totalAssetsCents - totalLiabilitiesCents;

  const byTypeMap = new Map<AssetKind, number>();
  for (const asset of activeAssets) {
    byTypeMap.set(asset.kind, (byTypeMap.get(asset.kind) ?? 0) + asset.valueInDisplayCurrencyCents);
  }
  const byType: NetWorthByTypeDTO[] = Array.from(byTypeMap.entries()).map(([kind, valueCents]) => ({
    kind,
    valueCents,
    pct: totalAssetsCents !== 0 ? valueCents / totalAssetsCents : 0,
  }));

  const assetsChangeCents = activeAssets.reduce(
    (sum, a) => sum + convert(a.allTimeChangeCents, a.currency, displayCurrency),
    0,
  );
  const liabilitiesChangeCents = allLiabilities.reduce(
    (sum, l) =>
      sum + convert(getLiabilityAllTimeChangeCents(l.id, l.currentBalanceCents), l.currency, displayCurrency),
    0,
  );
  const allTimeChangeCents = assetsChangeCents - liabilitiesChangeCents;
  const priorNetWorthCents = totalNetWorthCents - allTimeChangeCents;
  const allTimeChangePct = priorNetWorthCents !== 0 ? allTimeChangeCents / priorNetWorthCents : null;

  return {
    displayCurrency,
    totalAssetsCents,
    totalLiabilitiesCents,
    totalNetWorthCents,
    allTimeChangeCents,
    allTimeChangePct,
    byType,
  };
}

interface Timeline {
  currency: 'EUR' | 'GBP' | 'USD';
  points: { date: string; valueCents: number }[];
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function valueAt(timeline: Timeline, date: string): number {
  let result = 0;
  for (const point of timeline.points) {
    if (point.date <= date) {
      result = point.valueCents;
    } else {
      break;
    }
  }
  return result;
}

export function getNetWorthHistory(from?: string, to?: string): NetWorthHistoryPointDTO[] {
  const displayCurrency = getDisplayCurrency();

  const assetTimelines: Timeline[] = db
    .select()
    .from(assets)
    .all()
    .map((asset) => ({
      currency: asset.currency,
      points: db
        .select()
        .from(assetValueHistory)
        .where(eq(assetValueHistory.assetId, asset.id))
        .orderBy(assetValueHistory.recordedAt)
        .all()
        .map((row) => ({ date: toDateOnly(row.recordedAt), valueCents: row.computedValueCents })),
    }));

  const liabilityTimelines: Timeline[] = db
    .select()
    .from(liabilities)
    .all()
    .map((liability) => ({
      currency: liability.currency,
      points: db
        .select()
        .from(liabilityBalanceHistory)
        .where(eq(liabilityBalanceHistory.liabilityId, liability.id))
        .orderBy(liabilityBalanceHistory.recordedAt)
        .all()
        .map((row) => ({ date: toDateOnly(row.recordedAt), valueCents: row.balanceCents })),
    }));

  const allDates = new Set<string>();
  for (const timeline of [...assetTimelines, ...liabilityTimelines]) {
    for (const point of timeline.points) {
      allDates.add(point.date);
    }
  }

  let sortedDates = Array.from(allDates).sort();
  if (from) {
    sortedDates = sortedDates.filter((d) => d >= from);
  }
  if (to) {
    sortedDates = sortedDates.filter((d) => d <= to);
  }

  return sortedDates.map((date) => {
    const totalAssetsCents = assetTimelines.reduce(
      (sum, timeline) => sum + convert(valueAt(timeline, date), timeline.currency, displayCurrency, date),
      0,
    );
    const totalLiabilitiesCents = liabilityTimelines.reduce(
      (sum, timeline) => sum + convert(valueAt(timeline, date), timeline.currency, displayCurrency, date),
      0,
    );
    return {
      date,
      totalAssetsCents,
      totalLiabilitiesCents,
      totalNetWorthCents: totalAssetsCents - totalLiabilitiesCents,
    };
  });
}
