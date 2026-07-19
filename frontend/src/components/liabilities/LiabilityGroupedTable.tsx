import { Fragment } from 'react';
import { Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { LiabilityDTO } from '@finance/shared';
import { LIABILITY_KINDS } from '@finance/shared';
import { LiabilityTable } from './LiabilityTable';
import { LiabilityKindTag } from './LiabilityKindTag';
import { MoneyValue } from '../common/MoneyValue';

interface LiabilityGroupedTableProps {
  liabilities: LiabilityDTO[];
  onEdit: (liability: LiabilityDTO) => void;
  onDelete: (liability: LiabilityDTO) => void;
}

export function LiabilityGroupedTable({ liabilities, onEdit, onDelete }: LiabilityGroupedTableProps) {
  const { t } = useTranslation();

  const groups = LIABILITY_KINDS.map((kind) => {
    const items = liabilities.filter((l) => l.kind === kind);
    const balanceCents = items.reduce((sum, l) => sum + l.currentBalanceCents, 0);
    return { kind, items, balanceCents };
  })
    .filter((g) => g.items.length > 0)
    .sort((a, b) => b.balanceCents - a.balanceCents);

  return (
    <div>
      {groups.map((group, index) => (
        <Fragment key={group.kind}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 8px',
              marginTop: index === 0 ? 0 : 12,
              background: 'var(--ant-color-fill-alter, #fafafa)',
              borderRadius: 8,
            }}
          >
            <Space size={10}>
              <LiabilityKindTag kind={group.kind} />
              <Typography.Text type="secondary">
                {t('liabilityTable.liabilityCount', { count: group.items.length })}
              </Typography.Text>
            </Space>
            <Typography.Text strong>
              <MoneyValue cents={group.balanceCents} currency={group.items[0]?.currency ?? 'EUR'} />
            </Typography.Text>
          </div>
          <LiabilityTable
            liabilities={group.items}
            onEdit={onEdit}
            onDelete={onDelete}
            includeType={false}
            showHeader={index === 0}
          />
        </Fragment>
      ))}
    </div>
  );
}
