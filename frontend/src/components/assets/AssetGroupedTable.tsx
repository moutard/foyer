import { Fragment } from 'react';
import { Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { AssetDTO, AssetKind, Currency } from '@finance/shared';
import { ASSET_KINDS } from '@finance/shared';
import { AssetTable } from './AssetTable';
import { AssetKindTag } from '../common/AssetKindTag';
import { MoneyValue, formatPercent } from '../common/MoneyValue';

interface AssetGroupedTableProps {
  assets: AssetDTO[];
  totalAssetsCents: number;
  displayCurrency: Currency;
  onEdit: (asset: AssetDTO) => void;
  onArchive: (asset: AssetDTO) => void;
}

interface Group {
  kind: AssetKind;
  assets: AssetDTO[];
  valueCents: number;
  changeCents: number;
  changePct: number | null;
}

export function AssetGroupedTable({
  assets,
  totalAssetsCents,
  displayCurrency,
  onEdit,
  onArchive,
}: AssetGroupedTableProps) {
  const { t } = useTranslation();
  const groups: Group[] = ASSET_KINDS.map((kind) => {
    const groupAssets = assets.filter((a) => a.kind === kind);
    const valueCents = groupAssets.reduce((sum, a) => sum + a.valueInDisplayCurrencyCents, 0);
    const changeCents = groupAssets.reduce((sum, a) => sum + a.allTimeChangeInDisplayCurrencyCents, 0);
    const priorCents = valueCents - changeCents;
    return {
      kind,
      assets: groupAssets,
      valueCents,
      changeCents,
      changePct: priorCents !== 0 ? changeCents / priorCents : null,
    };
  })
    .filter((g) => g.assets.length > 0)
    .sort((a, b) => b.valueCents - a.valueCents);

  return (
    <div>
      {groups.map((group, index) => {
        const pctColor =
          group.changePct === null
            ? undefined
            : group.changePct > 0
              ? '#006300'
              : group.changePct < 0
                ? '#d03b3b'
                : undefined;
        return (
          <Fragment key={group.kind}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 8px',
                marginTop: index === 0 ? 0 : 12,
                background: '#fafafa',
                borderRadius: 8,
              }}
            >
              <Space size={10}>
                <AssetKindTag kind={group.kind} />
                <Typography.Text type="secondary">
                  {t('assetTable.assetCount', { count: group.assets.length })}
                </Typography.Text>
              </Space>
              <Space size={16}>
                <Typography.Text strong>
                  <MoneyValue cents={group.valueCents} currency={displayCurrency} />
                </Typography.Text>
                <Typography.Text style={{ color: pctColor, minWidth: 72, textAlign: 'right' }}>
                  {formatPercent(group.changePct)}
                </Typography.Text>
              </Space>
            </div>
            <AssetTable
              assets={group.assets}
              totalAssetsCents={totalAssetsCents}
              displayCurrency={displayCurrency}
              onEdit={onEdit}
              onArchive={onArchive}
              includeType={false}
              showHeader={index === 0}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
