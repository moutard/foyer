import { Tag } from 'antd';
import type { AssetKind } from '@finance/shared';
import { ASSET_KIND_COLORS, ASSET_KIND_LABELS } from '../../theme/chartColors';

export function AssetKindTag({ kind }: { kind: AssetKind }) {
  return (
    <Tag
      color={ASSET_KIND_COLORS[kind]}
      style={{ borderRadius: 999, paddingInline: 10 }}
    >
      {ASSET_KIND_LABELS[kind]}
    </Tag>
  );
}
