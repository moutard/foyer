import { Table, Tag, Typography, Dropdown, Button } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { LiabilityDTO } from '@finance/shared';
import { MoneyValue } from '../common/MoneyValue';

interface LiabilityTableProps {
  liabilities: LiabilityDTO[];
  onEdit: (liability: LiabilityDTO) => void;
  onDelete: (liability: LiabilityDTO) => void;
}

export function LiabilityTable({ liabilities, onEdit, onDelete }: LiabilityTableProps) {
  const navigate = useNavigate();
  return (
    <Table<LiabilityDTO>
      rowKey="id"
      dataSource={liabilities}
      pagination={false}
      onRow={(liability) => ({
        onClick: () => navigate(`/liabilities/${liability.id}`),
        style: { cursor: 'pointer' },
      })}
      columns={[
        {
          title: 'Nom',
          dataIndex: 'name',
          render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
        },
        {
          title: 'Type',
          dataIndex: 'kind',
          render: (kind: LiabilityDTO['kind']) => (
            <Tag color={kind === 'mortgage' ? '#4a3aa7' : '#898781'}>
              {kind === 'mortgage' ? 'Crédit immobilier' : 'Autre'}
            </Tag>
          ),
        },
        {
          title: 'Bien lié',
          dataIndex: 'linkedAssetName',
          render: (name: string | null) => name ?? <Typography.Text type="secondary">—</Typography.Text>,
        },
        {
          title: 'Solde restant dû',
          key: 'balance',
          align: 'right',
          render: (_, liability) => <MoneyValue cents={liability.currentBalanceCents} currency={liability.currency} />,
        },
        {
          title: "Taux d'intérêt",
          dataIndex: 'interestRateBps',
          align: 'right',
          render: (bps: number | null) => (bps != null ? `${(bps / 100).toFixed(2)}%` : '—'),
        },
        {
          key: 'actions',
          width: 48,
          render: (_, liability) => {
            const items: MenuProps['items'] = [
              { key: 'edit', label: 'Modifier', onClick: () => onEdit(liability) },
              { key: 'delete', label: 'Supprimer', danger: true, onClick: () => onDelete(liability) },
            ];
            return (
              <Dropdown menu={{ items }} trigger={['click']}>
                <Button type="text" icon={<MoreOutlined />} onClick={(e) => e.stopPropagation()} />
              </Dropdown>
            );
          },
        },
      ]}
    />
  );
}
