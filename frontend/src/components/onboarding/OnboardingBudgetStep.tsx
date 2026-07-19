import { useState } from 'react';
import { Button, Spin, Typography } from 'antd';
import { FilePdfOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useBudget } from '../../api/budget';
import { ImportBudgetStatementModal } from '../budget/ImportBudgetStatementModal';

export function OnboardingBudgetStep() {
  const { t } = useTranslation();
  const { data: budget, isLoading } = useBudget('plan');
  const [importOpen, setImportOpen] = useState(false);

  if (isLoading || !budget) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
        {t('onboarding.budgetHint')}
      </Typography.Paragraph>
      <Button type="primary" icon={<FilePdfOutlined />} onClick={() => setImportOpen(true)}>
        {t('onboarding.importBudgetPdf')}
      </Button>
      <ImportBudgetStatementModal
        open={importOpen}
        categories={budget.categories}
        onClose={() => setImportOpen(false)}
        onApplied={() => setImportOpen(false)}
      />
    </div>
  );
}
