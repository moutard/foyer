import { useTranslation } from 'react-i18next';
import type { LiabilityKind } from '@finance/shared';
import { TypeTag } from '../common/TypeTag';

function kindColor(kind: LiabilityKind): string {
  switch (kind) {
    case 'mortgage':
      return '#4a3aa7';
    case 'loan':
      return '#2a78d6';
    default:
      return '#898781';
  }
}

export function LiabilityKindTag({ kind }: { kind: LiabilityKind }) {
  const { t } = useTranslation();
  return <TypeTag color={kindColor(kind)}>{t(`liabilities.${kind}`)}</TypeTag>;
}
