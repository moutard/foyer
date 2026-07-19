import type { TFunction } from 'i18next';
import type { AssetKind } from '@finance/shared';

export function assetKindLabel(kind: AssetKind, t: TFunction): string {
  return t(`assetKinds.${kind}`);
}
