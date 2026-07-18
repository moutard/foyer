import { desc, eq } from 'drizzle-orm';
import type {
  AmortizationDTO,
  CreateLiabilityInput,
  LiabilityBalanceHistoryPointDTO,
  LiabilityDTO,
  UpdateLiabilityInput,
} from '@finance/shared';
import { db } from '../../db/client';
import { assets, liabilities, liabilityBalanceHistory } from '../../db/schema';
import { isSameUtcDay } from '../../utils/dates';
import { computeAmortization } from './amortization';
import { AppError } from '../../utils/AppError';

type LiabilityRow = typeof liabilities.$inferSelect;

function toDTO(liability: LiabilityRow): LiabilityDTO {
  const linkedAsset = liability.linkedAssetId
    ? db.select().from(assets).where(eq(assets.id, liability.linkedAssetId)).get()
    : undefined;

  return {
    id: liability.id,
    name: liability.name,
    kind: liability.kind,
    currency: liability.currency,
    currentBalanceCents: liability.currentBalanceCents,
    originalAmountCents: liability.originalAmountCents,
    interestRateBps: liability.interestRateBps,
    startDate: liability.startDate,
    termMonths: liability.termMonths,
    linkedAssetId: liability.linkedAssetId,
    linkedAssetName: linkedAsset?.name ?? null,
    notes: liability.notes,
    createdAt: liability.createdAt.toISOString(),
    updatedAt: liability.updatedAt.toISOString(),
  };
}

function assertLinkedAssetExists(linkedAssetId: number | null | undefined) {
  if (linkedAssetId == null) {
    return;
  }
  const asset = db.select().from(assets).where(eq(assets.id, linkedAssetId)).get();
  if (!asset) {
    throw AppError.badRequest('linkedAssetId does not reference an existing asset');
  }
}

/** Records a balance snapshot, updating today's point in place instead of stacking a same-day one. */
function recordBalanceHistoryPoint(liabilityId: number, balanceCents: number) {
  const latest = db
    .select()
    .from(liabilityBalanceHistory)
    .where(eq(liabilityBalanceHistory.liabilityId, liabilityId))
    .orderBy(desc(liabilityBalanceHistory.recordedAt))
    .limit(1)
    .get();

  if (latest && isSameUtcDay(latest.recordedAt, new Date())) {
    db.update(liabilityBalanceHistory)
      .set({ balanceCents, recordedAt: new Date() })
      .where(eq(liabilityBalanceHistory.id, latest.id))
      .run();
  } else {
    db.insert(liabilityBalanceHistory).values({ liabilityId, balanceCents }).run();
  }
}

export function listLiabilities(): LiabilityDTO[] {
  return db.select().from(liabilities).all().map(toDTO);
}

export function getLiabilityOrThrow(id: number): LiabilityRow {
  const liability = db.select().from(liabilities).where(eq(liabilities.id, id)).get();
  if (!liability) {
    throw AppError.notFound('Liability not found');
  }
  return liability;
}

export function getLiability(id: number): LiabilityDTO {
  return toDTO(getLiabilityOrThrow(id));
}

export function createLiability(input: CreateLiabilityInput): LiabilityDTO {
  assertLinkedAssetExists(input.linkedAssetId);

  const liability = db
    .insert(liabilities)
    .values({
      name: input.name,
      kind: input.kind,
      currency: input.currency,
      currentBalanceCents: input.currentBalanceCents,
      originalAmountCents: input.originalAmountCents ?? null,
      interestRateBps: input.interestRateBps ?? null,
      startDate: input.startDate ?? null,
      termMonths: input.termMonths ?? null,
      linkedAssetId: input.linkedAssetId ?? null,
      notes: input.notes ?? null,
    })
    .returning()
    .get();

  recordBalanceHistoryPoint(liability.id, liability.currentBalanceCents);

  return toDTO(liability);
}

export function updateLiability(id: number, input: UpdateLiabilityInput): LiabilityDTO {
  const existing = getLiabilityOrThrow(id);
  if (input.linkedAssetId !== undefined) {
    assertLinkedAssetExists(input.linkedAssetId);
  }

  const balanceChanged =
    input.currentBalanceCents !== undefined && input.currentBalanceCents !== existing.currentBalanceCents;

  const liability = db
    .update(liabilities)
    .set({
      name: input.name ?? existing.name,
      currentBalanceCents: input.currentBalanceCents ?? existing.currentBalanceCents,
      originalAmountCents: input.originalAmountCents !== undefined ? input.originalAmountCents : existing.originalAmountCents,
      interestRateBps: input.interestRateBps !== undefined ? input.interestRateBps : existing.interestRateBps,
      startDate: input.startDate !== undefined ? input.startDate : existing.startDate,
      termMonths: input.termMonths !== undefined ? input.termMonths : existing.termMonths,
      linkedAssetId: input.linkedAssetId !== undefined ? input.linkedAssetId : existing.linkedAssetId,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      updatedAt: new Date(),
    })
    .where(eq(liabilities.id, id))
    .returning()
    .get();

  if (balanceChanged) {
    recordBalanceHistoryPoint(id, liability.currentBalanceCents);
  }

  return toDTO(liability);
}

export function deleteLiability(id: number): void {
  getLiabilityOrThrow(id);
  db.delete(liabilities).where(eq(liabilities.id, id)).run();
}

export function getLiabilityAmortization(id: number): AmortizationDTO | null {
  const liability = getLiabilityOrThrow(id);
  return computeAmortization({
    currency: liability.currency,
    originalAmountCents: liability.originalAmountCents,
    interestRateBps: liability.interestRateBps,
    termMonths: liability.termMonths,
    startDate: liability.startDate,
    currentBalanceCents: liability.currentBalanceCents,
  });
}

export function getLiabilityHistory(id: number): LiabilityBalanceHistoryPointDTO[] {
  getLiabilityOrThrow(id);
  return db
    .select()
    .from(liabilityBalanceHistory)
    .where(eq(liabilityBalanceHistory.liabilityId, id))
    .orderBy(liabilityBalanceHistory.recordedAt)
    .all()
    .map((row) => ({
      id: row.id,
      recordedAt: row.recordedAt.toISOString(),
      balanceCents: row.balanceCents,
    }));
}
