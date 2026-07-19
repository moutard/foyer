import { and, desc, eq, gte, lt } from 'drizzle-orm';
import type { AssetDTO, AssetOwnerDTO, AssetValueHistoryPointDTO, CreateAssetInput, UpdateAssetInput } from '@finance/shared';
import { db } from '../../db/client';
import { assetOwners, assetValueHistory, assets, familyMembers, liabilities } from '../../db/schema';
import { convert } from '../../utils/currency';
import { getDisplayCurrency } from '../settings/settings.service';
import { AppError } from '../../utils/AppError';

type AssetRow = typeof assets.$inferSelect;

export function computeValueCents(asset: {
  valuationType: string;
  quantity: string | null;
  unitPriceCents: number | null;
  currentValueCents: number | null;
}): number {
  if (asset.valuationType === 'quantity') {
    const quantity = Number(asset.quantity ?? 0);
    const unitPrice = asset.unitPriceCents ?? 0;
    return Math.round(quantity * unitPrice);
  }
  return asset.currentValueCents ?? 0;
}

function getOwners(assetId: number): AssetOwnerDTO[] {
  return db
    .select({
      familyMemberId: assetOwners.familyMemberId,
      firstName: familyMembers.firstName,
      lastName: familyMembers.lastName,
      avatar: familyMembers.avatar,
      ownershipBps: assetOwners.ownershipBps,
    })
    .from(assetOwners)
    .innerJoin(familyMembers, eq(assetOwners.familyMemberId, familyMembers.id))
    .where(eq(assetOwners.assetId, assetId))
    .all();
}

function getLinkedLiabilitiesBalanceCents(assetId: number, assetCurrency: AssetRow['currency']): number {
  const linked = db.select().from(liabilities).where(eq(liabilities.linkedAssetId, assetId)).all();
  return linked.reduce((sum, l) => sum + convert(l.currentBalanceCents, l.currency, assetCurrency), 0);
}

function getAllTimeChange(assetId: number, currentComputedValueCents: number): { changeCents: number; changePct: number | null } {
  const first = db
    .select()
    .from(assetValueHistory)
    .where(eq(assetValueHistory.assetId, assetId))
    .orderBy(assetValueHistory.recordedAt)
    .limit(1)
    .get();
  if (!first) {
    return { changeCents: 0, changePct: null };
  }
  const changeCents = currentComputedValueCents - first.computedValueCents;
  const changePct = first.computedValueCents !== 0 ? changeCents / first.computedValueCents : null;
  return { changeCents, changePct };
}

function toDTO(asset: AssetRow): AssetDTO {
  const computedValueCents = computeValueCents(asset);
  const displayCurrency = getDisplayCurrency();
  const valueInDisplayCurrencyCents = convert(computedValueCents, asset.currency, displayCurrency);
  const linkedLiabilitiesBalanceCents = getLinkedLiabilitiesBalanceCents(asset.id, asset.currency);
  const { changeCents, changePct } = getAllTimeChange(asset.id, computedValueCents);

  return {
    id: asset.id,
    name: asset.name,
    kind: asset.kind,
    valuationType: asset.valuationType,
    currency: asset.currency,
    quantity: asset.quantity,
    unitPriceCents: asset.unitPriceCents,
    currentValueCents: asset.currentValueCents,
    computedValueCents,
    valueInDisplayCurrencyCents,
    linkedLiabilitiesBalanceCents,
    netEquityCents: computedValueCents - linkedLiabilitiesBalanceCents,
    allTimeChangeCents: changeCents,
    allTimeChangeInDisplayCurrencyCents: convert(changeCents, asset.currency, displayCurrency),
    allTimeChangePct: changePct,
    envelope: asset.envelope,
    isin: asset.isin,
    notes: asset.notes,
    archived: asset.archived,
    owners: getOwners(asset.id),
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

function assertOwnersValid(owners: { familyMemberId: number; ownershipBps: number }[]) {
  if (owners.length === 0) {
    throw AppError.badRequest('An asset must have at least one owner');
  }
  const total = owners.reduce((sum, o) => sum + o.ownershipBps, 0);
  if (total !== 10000) {
    throw AppError.badRequest('Ownership shares must add up to 100%', { totalBps: total });
  }
}

function assertValuationConsistent(input: {
  valuationType: string;
  quantity?: string | null;
  unitPriceCents?: number | null;
  currentValueCents?: number | null;
}) {
  if (input.valuationType === 'quantity') {
    if (input.quantity == null || input.unitPriceCents == null) {
      throw AppError.badRequest('Quantity-based assets require quantity and unitPriceCents');
    }
  } else if (input.currentValueCents == null) {
    throw AppError.badRequest('Direct-valuation assets require currentValueCents');
  }
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Records a value snapshot at `date` (default now). To keep the history chart at
 * a sensible daily granularity, if a point already exists on that day it is
 * updated in place rather than stacking a second same-day point. Dating in the
 * past lets imported (old) statements build up the history.
 */
function recordHistoryPoint(
  assetId: number,
  asset: {
    quantity: string | null;
    unitPriceCents: number | null;
    currentValueCents: number | null;
    valuationType: string;
  },
  date: Date = new Date(),
) {
  const values = {
    quantity: asset.quantity ?? null,
    unitPriceCents: asset.unitPriceCents ?? null,
    currentValueCents: asset.currentValueCents ?? null,
    computedValueCents: computeValueCents(asset),
  };

  const dayStart = startOfUtcDay(date);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const sameDay = db
    .select()
    .from(assetValueHistory)
    .where(
      and(
        eq(assetValueHistory.assetId, assetId),
        gte(assetValueHistory.recordedAt, dayStart),
        lt(assetValueHistory.recordedAt, dayEnd),
      ),
    )
    .limit(1)
    .get();

  if (sameDay) {
    db.update(assetValueHistory)
      .set({ ...values, recordedAt: date })
      .where(eq(assetValueHistory.id, sameDay.id))
      .run();
  } else {
    db.insert(assetValueHistory).values({ assetId, ...values, recordedAt: date }).run();
  }
}

/** Finds a non-archived asset by its ISIN (for import de-duplication). */
export function getAssetByIsin(isin: string): AssetRow | undefined {
  return db
    .select()
    .from(assets)
    .where(and(eq(assets.isin, isin), eq(assets.archived, false)))
    .get();
}

/**
 * Adds a dated value point to an existing asset (used when re-importing a
 * statement). If the point is the most recent, the asset's current value is
 * updated to match. Returns the refreshed asset.
 */
export function recordValueAt(
  assetId: number,
  values: { quantity: string | null; unitPriceCents: number | null; currentValueCents: number | null },
  date: Date,
): AssetDTO {
  const asset = getAssetOrThrow(assetId);
  recordHistoryPoint(assetId, { ...values, valuationType: asset.valuationType }, date);

  const latest = db
    .select()
    .from(assetValueHistory)
    .where(eq(assetValueHistory.assetId, assetId))
    .orderBy(desc(assetValueHistory.recordedAt))
    .limit(1)
    .get();
  if (latest && latest.recordedAt.getTime() <= date.getTime()) {
    db.update(assets)
      .set({
        quantity: values.quantity,
        unitPriceCents: values.unitPriceCents,
        currentValueCents: values.currentValueCents,
        updatedAt: new Date(),
      })
      .where(eq(assets.id, assetId))
      .run();
  }
  return getAsset(assetId);
}

export function listAssets(includeArchived = false): AssetDTO[] {
  const rows = includeArchived
    ? db.select().from(assets).all()
    : db.select().from(assets).where(eq(assets.archived, false)).all();
  return rows.map(toDTO);
}

export function getAssetOrThrow(id: number): AssetRow {
  const asset = db.select().from(assets).where(eq(assets.id, id)).get();
  if (!asset) {
    throw AppError.notFound('Asset not found');
  }
  return asset;
}

export function getAsset(id: number): AssetDTO {
  return toDTO(getAssetOrThrow(id));
}

export function createAsset(input: CreateAssetInput, asOfDate?: Date): AssetDTO {
  assertValuationConsistent(input);
  assertOwnersValid(input.owners);

  const asset = db
    .insert(assets)
    .values({
      name: input.name,
      kind: input.kind,
      valuationType: input.valuationType,
      currency: input.currency,
      quantity: input.quantity ?? null,
      unitPriceCents: input.unitPriceCents ?? null,
      currentValueCents: input.currentValueCents ?? null,
      envelope: input.envelope ?? null,
      isin: input.isin ?? null,
      notes: input.notes ?? null,
    })
    .returning()
    .get();

  db.insert(assetOwners)
    .values(input.owners.map((o) => ({ assetId: asset.id, familyMemberId: o.familyMemberId, ownershipBps: o.ownershipBps })))
    .run();

  recordHistoryPoint(asset.id, asset, asOfDate);

  return toDTO(asset);
}

export function updateAsset(id: number, input: UpdateAssetInput): AssetDTO {
  const existing = getAssetOrThrow(id);

  const merged = {
    valuationType: existing.valuationType,
    quantity: input.quantity !== undefined ? input.quantity : existing.quantity,
    unitPriceCents: input.unitPriceCents !== undefined ? input.unitPriceCents : existing.unitPriceCents,
    currentValueCents: input.currentValueCents !== undefined ? input.currentValueCents : existing.currentValueCents,
  };
  assertValuationConsistent(merged);

  const valueFieldsChanged =
    (input.quantity !== undefined && input.quantity !== existing.quantity) ||
    (input.unitPriceCents !== undefined && input.unitPriceCents !== existing.unitPriceCents) ||
    (input.currentValueCents !== undefined && input.currentValueCents !== existing.currentValueCents);

  const asset = db
    .update(assets)
    .set({
      name: input.name ?? existing.name,
      quantity: merged.quantity,
      unitPriceCents: merged.unitPriceCents,
      currentValueCents: merged.currentValueCents,
      envelope: input.envelope !== undefined ? input.envelope : existing.envelope,
      isin: input.isin !== undefined ? input.isin : existing.isin,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      updatedAt: new Date(),
    })
    .where(eq(assets.id, id))
    .returning()
    .get();

  if (input.owners) {
    assertOwnersValid(input.owners);
    db.delete(assetOwners).where(eq(assetOwners.assetId, id)).run();
    db.insert(assetOwners)
      .values(input.owners.map((o) => ({ assetId: id, familyMemberId: o.familyMemberId, ownershipBps: o.ownershipBps })))
      .run();
  }

  if (valueFieldsChanged) {
    recordHistoryPoint(id, asset);
  }

  return toDTO(asset);
}

export function archiveAsset(id: number): void {
  getAssetOrThrow(id);
  db.update(assets).set({ archived: true, updatedAt: new Date() }).where(eq(assets.id, id)).run();
}

export function getAssetHistory(id: number): AssetValueHistoryPointDTO[] {
  getAssetOrThrow(id);
  return db
    .select()
    .from(assetValueHistory)
    .where(eq(assetValueHistory.assetId, id))
    .orderBy(assetValueHistory.recordedAt)
    .all()
    .map((row) => ({
      id: row.id,
      recordedAt: row.recordedAt.toISOString(),
      quantity: row.quantity,
      unitPriceCents: row.unitPriceCents,
      currentValueCents: row.currentValueCents,
      computedValueCents: row.computedValueCents,
    }));
}
