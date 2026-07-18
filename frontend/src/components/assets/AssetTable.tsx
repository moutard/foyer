import { Table, Space, Typography, Progress, Dropdown, Button, Avatar, Tooltip } from 'antd';
import type { MenuProps, TableColumnsType } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { AssetDTO, Currency } from '@finance/shared';
import { AssetKindTag } from '../common/AssetKindTag';
import { MoneyValue, formatPercent } from '../common/MoneyValue';
import { MemberAvatar } from '../common/MemberAvatar';
import { ASSET_KIND_COLORS } from '../../theme/chartColors';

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
  const navigate = useNavigate();

  const columns: TableColumnsType<AssetDTO> = [
    {
      title: 'Nom',
      dataIndex: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
    },
    ...(includeType
      ? [
          {
            title: 'Type',
            dataIndex: 'kind',
            width: 200,
            sorter: (a: AssetDTO, b: AssetDTO) => a.kind.localeCompare(b.kind),
            render: (kind: AssetDTO['kind']) => <AssetKindTag kind={kind} />,
          },
        ]
      : []),
    {
      title: 'Répartition',
      key: 'distribution',
      width: 150,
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
              strokeColor={ASSET_KIND_COLORS[asset.kind]}
            />
            <span>{(pct * 100).toFixed(1)}%</span>
          </Space>
        );
      },
    },
    {
      title: 'Propriétaires',
      key: 'owners',
      width: 140,
      render: (_, asset) => (
        <Avatar.Group max={{ count: 3 }}>
          {asset.owners.map((owner) => (
            <Tooltip key={owner.familyMemberId} title={`${owner.firstName} ${owner.lastName}`}>
              <MemberAvatar
                avatar={owner.avatar}
                firstName={owner.firstName}
                lastName={owner.lastName}
                size="small"
              />
            </Tooltip>
          ))}
        </Avatar.Group>
      ),
    },
    {
      title: 'Valeur',
      key: 'value',
      align: 'right',
      width: 160,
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
      width: 150,
      sorter: (a, b) => a.allTimeChangeInDisplayCurrencyCents - b.allTimeChangeInDisplayCurrencyCents,
      render: (_, asset) => <MoneyValue cents={asset.allTimeChangeCents} currency={asset.currency} signed />,
    },
    {
      title: 'Var. totale',
      key: 'change-pct',
      align: 'right',
      width: 120,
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
      render: (_, asset) => {
        const items: MenuProps['items'] = [
          { key: 'edit', label: 'Modifier', onClick: () => onEdit(asset) },
          { key: 'archive', label: 'Archiver', danger: true, onClick: () => onArchive(asset) },
        ];
        return (
          <Dropdown menu={{ items }} trigger={['click']}>
            <Button type="text" icon={<MoreOutlined />} onClick={(e) => e.stopPropagation()} />
          </Dropdown>
        );
      },
    },
  ];

  return (
    <Table<AssetDTO>
      rowKey="id"
      dataSource={assets}
      pagination={false}
      showHeader={showHeader}
      tableLayout="fixed"
      onRow={(asset) => ({ onClick: () => navigate(`/assets/${asset.id}`), style: { cursor: 'pointer' } })}
      columns={columns}
    />
  );
}
