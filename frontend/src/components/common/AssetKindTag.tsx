import { useTranslation } from 'react-i18next';
import type { AssetKind } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { assetKindLabel } from '../../i18n/assetKindLabels';
import { TypeTag } from './TypeTag';

export function AssetKindTag({ kind }: { kind: AssetKind }) {
  const { t } = useTranslation();
  const { assetKind } = useChartPalette();
  return <TypeTag color={assetKind[kind]}>{assetKindLabel(kind, t)}</TypeTag>;
}
