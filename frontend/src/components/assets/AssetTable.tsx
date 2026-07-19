import { Table, Space, Typography, Progress, Dropdown, Button, Avatar } from 'antd';
import type { MenuProps, TableColumnsType } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AssetDTO, Currency } from '@finance/shared';
import { AssetKindTag } from '../common/AssetKindTag';
import { TypeTag } from '../common/TypeTag';
import { MoneyValue, formatPercent } from '../common/MoneyValue';
import { MemberAvatar } from '../common/MemberAvatar';
import { useChartPalette } from '../../theme/chartColors';

interface AssetTableProps {
  assets: AssetDTO[];
  totalAssetsCents: number;
  displayCurrency: Currency;
  onEdit: (asset: AssetDTO) => void;
  onArchive: (asset: AssetDTO) => void;
  /** Hide the redundant "Type" column when the table is already grouped by type. */
  includeType?: boolean;
  showHeader?: boolean;
}

export function AssetTable({
  assets,
  totalAssetsCents,
  displayCurrency,
  onEdit,
  onArchive,
  includeType = true,
  showHeader = true,
}: AssetTableProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { assetKind } = useChartPalette();

  const columns: TableColumnsType<AssetDTO> = [
    {
      title: t('common.name'),
      dataIndex: 'name',
      width: 220,
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string) => (
        <Typography.Text strong ellipsis={{ tooltip: name }}>
          {name}
        </Typography.Text>
      ),
    },
    ...(includeType
      ? [
          {
            title: t('common.type'),
            dataIndex: 'kind',
            width: 200,
            sorter: (a: AssetDTO, b: AssetDTO) => a.kind.localeCompare(b.kind),
            render: (kind: AssetDTO['kind'], asset: AssetDTO) => (
              <Space size={4} wrap={false}>
                <AssetKindTag kind={kind} />
                {asset.envelope && <TypeTag>{asset.envelope}</TypeTag>}
              </Space>
            ),
          },
        ]
      : []),
    {
      title: t('assetTable.allocation'),
      key: 'distribution',
      width: 120,
      sorter: (a, b) => a.valueInDisplayCurrencyCents - b.valueInDisplayCurrencyCents,
      render: (_, asset) => {
        const pct = totalAssetsCents !== 0 ? asset.valueInDisplayCurrencyCents / totalAssetsCents : 0;
        return (
          <Space>
            <Progress
              type="circle"
              size={22}
              percent={Math.round(pct * 100)}
              showInfo={false}
              strokeColor={assetKind[asset.kind]}
            />
            <span>{(pct * 100).toFixed(1)}%</span>
          </Space>
        );
      },
    },
    {
      title: t('assetTable.owners'),
      key: 'owners',
      width: 120,
      render: (_, asset) => (
        <Avatar.Group max={{ count: 3 }}>
          {asset.owners.map((owner) => (
            <MemberAvatar
              key={owner.familyMemberId}
              avatar={owner.avatar}
              firstName={owner.firstName}
              lastName={owner.lastName}
              size="small"
              showTooltip
            />
          ))}
        </Avatar.Group>
      ),
    },
    {
      title: t('assetTable.value'),
      key: 'value',
      align: 'right',
      width: 140,
      defaultSortOrder: 'descend',
      sorter: (a, b) => a.valueInDisplayCurrencyCents - b.valueInDisplayCurrencyCents,
      render: (_, asset) => (
        <div>
          <div>
            <MoneyValue cents={asset.computedValueCents} currency={asset.currency} />
          </div>
          {asset.currency !== displayCurrency && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              <MoneyValue cents={asset.valueInDisplayCurrencyCents} currency={displayCurrency} />
            </Typography.Text>
          )}
        </div>
      ),
    },
    {
      title: 'P&L',
      key: 'pnl',
      align: 'right',
      width: 130,
      sorter: (a, b) => a.allTimeChangeInDisplayCurrencyCents - b.allTimeChangeInDisplayCurrencyCents,
      render: (_, asset) => <MoneyValue cents={asset.allTimeChangeCents} currency={asset.currency} signed />,
    },
    {
      title: t('assetTable.totalVar'),
      key: 'change-pct',
      align: 'right',
      width: 110,
      sorter: (a, b) => (a.allTimeChangePct ?? 0) - (b.allTimeChangePct ?? 0),
      render: (_, asset) => {
        const pct = asset.allTimeChangePct;
        const color = pct === null ? undefined : pct > 0 ? '#006300' : pct < 0 ? '#d03b3b' : undefined;
        return <span style={{ color }}>{formatPercent(pct)}</span>;
      },
    },
    {
      key: 'actions',
      width: 56,
      fixed: 'right',
      render: (_, asset) => {
        const items: MenuProps['items'] = [
          { key: 'edit', label: t('common.edit'), onClick: () => onEdit(asset) },
          { key: 'archive', label: t('common.archive'), danger: true, onClick: () => onArchive(asset) },
        ];
        return (
          <Dropdown menu={{ items }} trigger={['click']}>
            <Button type="text" icon={<MoreOutlined />} onClick={(e) => e.stopPropagation()} />
          </Dropdown>
        );
      },
    },
  ];

  // Keep a usable column layout; scroll horizontally instead of crushing cells.
  const scrollX = includeType ? 1100 : 900;

  return (
    <Table<AssetDTO>
      rowKey="id"
      dataSource={assets}
      pagination={false}
      showHeader={showHeader}
      scroll={{ x: scrollX }}
      onRow={(asset) => ({ onClick: () => navigate(`/assets/${asset.id}`), style: { cursor: 'pointer' } })}
      columns={columns}
    />
  );
}
