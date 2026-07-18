import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../../db/client';
import { familyMembers } from '../../db/schema';
import * as assetsService from '../assets/assets.service';
import * as liabilitiesService from '../liabilities/liabilities.service';

let memberId: number;

beforeAll(() => {
  const member = db
    .insert(familyMembers)
    .values({ firstName: 'Test', lastName: 'User' })
    .returning()
    .get();
  memberId = member.id;
});

describe('asset value history', () => {
  it('keeps one history point per day, updating it in place on a same-day change', () => {
    const asset = assetsService.createAsset({
      name: 'Test PEA',
      kind: 'investment_account',
      valuationType: 'quantity',
      currency: 'EUR',
      quantity: '10',
      unitPriceCents: 10000,
      owners: [{ familyMemberId: memberId, ownershipBps: 10000 }],
    });
    expect(asset.computedValueCents).toBe(100000);
    expect(assetsService.getAssetHistory(asset.id)).toHaveLength(1);

    // Same-day update overwrites today's point rather than stacking a second one.
    assetsService.updateAsset(asset.id, { unitPriceCents: 12000 });
    const history = assetsService.getAssetHistory(asset.id);
    expect(history).toHaveLength(1);
    expect(history[0]!.computedValueCents).toBe(120000);
  });

  it('does not record a new history point when unrelated fields change', () => {
    const asset = assetsService.createAsset({
      name: 'Test cash',
      kind: 'cash',
      valuationType: 'direct',
      currency: 'EUR',
      currentValueCents: 50000,
      owners: [{ familyMemberId: memberId, ownershipBps: 10000 }],
    });
    assetsService.updateAsset(asset.id, { notes: 'just a note' });
    expect(assetsService.getAssetHistory(asset.id)).toHaveLength(1);
  });
});

describe('liability net equity on a linked asset', () => {
  it('subtracts the linked liability balance from the asset value', () => {
    const property = assetsService.createAsset({
      name: 'Test property',
      kind: 'real_estate',
      valuationType: 'direct',
      currency: 'EUR',
      currentValueCents: 500000,
      owners: [{ familyMemberId: memberId, ownershipBps: 10000 }],
    });

    const mortgage = liabilitiesService.createLiability({
      name: 'Test mortgage',
      kind: 'mortgage',
      currency: 'EUR',
      currentBalanceCents: 300000,
      linkedAssetId: property.id,
    });

    const withMortgage = assetsService.getAsset(property.id);
    expect(withMortgage.netEquityCents).toBe(200000);

    liabilitiesService.updateLiability(mortgage.id, { currentBalanceCents: 250000 });
    const afterPaydown = assetsService.getAsset(property.id);
    expect(afterPaydown.netEquityCents).toBe(250000);
    // Same-day balance change updates today's point in place.
    expect(liabilitiesService.getLiabilityHistory(mortgage.id)).toHaveLength(1);
    expect(liabilitiesService.getLiabilityHistory(mortgage.id)[0]!.balanceCents).toBe(250000);
  });
});
