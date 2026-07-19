import { useState } from 'react';
import { Card, Button, Empty, Modal, Spin } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { LiabilityDTO } from '@finance/shared';
import { useLiabilities, useDeleteLiability } from '../api/liabilities';
import { useAssets } from '../api/assets';
import { LiabilityTable } from '../components/liabilities/LiabilityTable';
import { LiabilityFormModal } from '../components/liabilities/LiabilityFormModal';

export function LiabilitiesPage() {
  const { t } = useTranslation();
  const { data: liabilities, isLoading } = useLiabilities();
  const { data: assets = [] } = useAssets();
  const deleteMutation = useDeleteLiability();
  const [formState, setFormState] = useState<{ open: boolean; liability?: LiabilityDTO }>({ open: false });

  const realEstateAssets = assets.filter((a) => a.kind === 'real_estate');

  function handleDelete(liability: LiabilityDTO) {
    Modal.confirm({
      title: t('liabilities.deleteConfirm'),
      content: t('common.definitive'),
      okText: t('common.delete'),
      okButtonProps: { danger: true },
      onOk: () => deleteMutation.mutate(liability.id),
    });
  }

  if (isLoading || !liabilities) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <Card
      title={t('liabilities.title')}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
          {t('liabilities.add')}
        </Button>
      }
    >
      {liabilities.length > 0 ? (
        <LiabilityTable
          liabilities={liabilities}
          onEdit={(liability) => setFormState({ open: true, liability })}
          onDelete={handleDelete}
        />
      ) : (
        <Empty description={t('liabilities.empty')} style={{ padding: 40 }} />
      )}

      <LiabilityFormModal
        open={formState.open}
        liability={formState.liability}
        realEstateAssets={realEstateAssets}
        onClose={() => setFormState({ open: false })}
      />
    </Card>
  );
}
