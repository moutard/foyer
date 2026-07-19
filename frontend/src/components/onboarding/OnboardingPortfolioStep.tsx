import { useState } from 'react';
import { Button, Space, Typography } from 'antd';
import { FilePdfOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useFamilyMembers } from '../../api/familyMembers';
import { AssetFormModal } from '../assets/AssetFormModal';
import { ImportStatementModal } from '../import/ImportStatementModal';

export function OnboardingPortfolioStep() {
  const { t } = useTranslation();
  const { data: familyMembers = [] } = useFamilyMembers();
  const [importOpen, setImportOpen] = useState(false);
  const [assetOpen, setAssetOpen] = useState(false);

  return (
    <div>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
        {t('onboarding.portfolioHint')}
      </Typography.Paragraph>
      <Space wrap size="middle">
        <Button type="primary" icon={<FilePdfOutlined />} onClick={() => setImportOpen(true)}>
          {t('onboarding.importPortfolioPdf')}
        </Button>
        <Button icon={<PlusOutlined />} onClick={() => setAssetOpen(true)}>
          {t('onboarding.addAssetManual')}
        </Button>
      </Space>
      <ImportStatementModal open={importOpen} onClose={() => setImportOpen(false)} />
      <AssetFormModal
        open={assetOpen}
        familyMembers={familyMembers}
        onClose={() => setAssetOpen(false)}
      />
    </div>
  );
}
