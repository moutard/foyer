import { Table, Typography, Dropdown, Button } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LiabilityDTO, LiabilityKind } from '@finance/shared';
import { MoneyValue } from '../common/MoneyValue';
import { LiabilityKindTag } from './LiabilityKindTag';

interface LiabilityTableProps {
  liabilities: LiabilityDTO[];
  onEdit: (liability: LiabilityDTO) => void;
  onDelete: (liability: LiabilityDTO) => void;
  /** Hide the type column when the table is already grouped by kind. */
  includeType?: boolean;
  showHeader?: boolean;
}

export function LiabilityTable({
  liabilities,
  onEdit,
  onDelete,
  includeType = true,
  showHeader = true,
}: LiabilityTableProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const scrollX = includeType ? 900 : 780;

  return (
    <Table<LiabilityDTO>
      rowKey="id"
      dataSource={liabilities}
      pagination={false}
      showHeader={showHeader}
      scroll={{ x: scrollX }}
      onRow={(liability) => ({
        onClick: () => navigate(`/liabilities/${liability.id}`),
        style: { cursor: 'pointer' },
      })}
      columns={[
        {
          title: t('common.name'),
          dataIndex: 'name',
          width: 200,
          ellipsis: true,
          render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
        },
        ...(includeType
          ? [
              {
                title: t('common.type'),
                dataIndex: 'kind' as const,
                width: 120,
                render: (kind: LiabilityKind) => <LiabilityKindTag kind={kind} />,
              },
            ]
          : []),
        {
          title: t('liabilities.repayment'),
          dataIndex: 'repaymentType',
          width: 140,
          render: (repayment: LiabilityDTO['repaymentType']) =>
            repayment === 'fixed_due_date'
              ? t('liabilities.fixedDueDate')
              : t('liabilities.amortising'),
        },
        {
          title: t('liabilityTable.linked'),
          dataIndex: 'linkedAssetName',
          width: 160,
          ellipsis: true,
          render: (name: string | null) =>
            name ?? <Typography.Text type="secondary">{t('common.none')}</Typography.Text>,
        },
        {
          title: t('liabilityTable.balance'),
          key: 'balance',
          align: 'right' as const,
          width: 140,
          render: (_: unknown, liability: LiabilityDTO) => (
            <MoneyValue cents={liability.currentBalanceCents} currency={liability.currency} />
          ),
        },
        {
          title: t('liabilityTable.rate'),
          dataIndex: 'interestRateBps',
          align: 'right' as const,
          width: 100,
          render: (bps: number | null) => (bps != null ? `${(bps / 100).toFixed(2)}%` : t('common.none')),
        },
        {
          key: 'actions',
          width: 56,
          fixed: 'right' as const,
          render: (_: unknown, liability: LiabilityDTO) => {
            const items: MenuProps['items'] = [
              { key: 'edit', label: t('common.edit'), onClick: () => onEdit(liability) },
              { key: 'delete', label: t('common.delete'), danger: true, onClick: () => onDelete(liability) },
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
