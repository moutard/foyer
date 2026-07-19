import { useMemo, useState } from 'react';
import {
  Modal,
  Upload,
  Button,
  Table,
  Select,
  Checkbox,
  Typography,
  Alert,
  Space,
  InputNumber,
  Input,
} from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { BudgetCategoryDTO, BudgetStatementTransactionDTO, Currency } from '@finance/shared';
import { ApiError } from '../../api/client';
import { useAnalyzeBudgetStatement, useApplyBudgetStatement } from '../../api/budget';
import { BrandLoader } from '../common/BrandLoader';
import { formatMoney } from '../common/MoneyValue';

interface ImportBudgetStatementModalProps {
  open: boolean;
  onClose: () => void;
  categories: BudgetCategoryDTO[];
  onApplied: (monthId: number) => void;
}

interface Row extends BudgetStatementTransactionDTO {
  key: number;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ImportBudgetStatementModal({
  open,
  onClose,
  categories,
  onApplied,
}: ImportBudgetStatementModalProps) {
  const { t, i18n } = useTranslation();
  const analyze = useAnalyzeBudgetStatement();
  const apply = useApplyBudgetStatement();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [currency, setCurrency] = useState<Currency>('EUR');

  function reset() {
    setRows(null);
    setYear(null);
    setMonth(null);
    setCurrency('EUR');
    analyze.reset();
    apply.reset();
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function onFile(file: File) {
    reset();
    const base64 = await readAsBase64(file);
    analyze.mutate(base64, {
      onSuccess: (result) => {
        setYear(result.year);
        setMonth(result.month);
        setCurrency(result.currency);
        setRows(result.transactions.map((tx, i) => ({ ...tx, key: i })));
      },
    });
    return false;
  }

  const selected = useMemo(() => (rows ?? []).filter((r) => r.include), [rows]);
  const totalCents = selected.reduce((sum, r) => sum + r.amountCents, 0);

  const monthLabel =
    year != null && month != null
      ? new Date(year, month - 1, 1).toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', {
          month: 'long',
          year: 'numeric',
        })
      : '';

  const analyzeError =
    analyze.error instanceof ApiError
      ? analyze.error.message
      : analyze.isError
        ? t('budgetImport.analyzeError')
        : null;

  function handleApply() {
    if (year == null || month == null || !rows) return;
    apply.mutate(
      {
        year,
        month,
        currency,
        transactions: selected.map((r) => ({
          label: r.label,
          amountCents: r.amountCents,
          currency: r.currency,
          categoryId: r.categoryId ?? categories.find((c) => c.iconKey === 'other')!.id,
          include: true,
        })),
      },
      {
        onSuccess: (result) => {
          handleClose();
          onApplied(result.month.id);
        },
      },
    );
  }

  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <Modal
      title={t('budgetImport.title')}
      open={open}
      onCancel={handleClose}
      width={920}
      destroyOnClose
      footer={
        rows ? (
          <Space>
            <Button onClick={handleClose}>{t('common.cancel')}</Button>
            <Button
              type="primary"
              disabled={selected.length === 0 || year == null || month == null}
              loading={apply.isPending}
              onClick={handleApply}
            >
              {t('budgetImport.apply', { count: selected.length, month: monthLabel })}
            </Button>
          </Space>
        ) : (
          <Button onClick={handleClose}>{t('common.cancel')}</Button>
        )
      }
    >
      {!rows ? (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Typography.Paragraph type="secondary">{t('budgetImport.help')}</Typography.Paragraph>
          {analyze.isPending ? (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <BrandLoader size={44} />
              <div style={{ marginTop: 12 }}>
                <Typography.Text type="secondary">{t('budgetImport.analyzing')}</Typography.Text>
              </div>
            </div>
          ) : (
            <Upload.Dragger
              accept="application/pdf,.pdf"
              maxCount={1}
              showUploadList={false}
              beforeUpload={(file) => {
                void onFile(file);
                return false;
              }}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">{t('budgetImport.dragText')}</p>
              <p className="ant-upload-hint">{t('budgetImport.dragHint')}</p>
            </Upload.Dragger>
          )}
          {analyzeError && <Alert type="error" showIcon message={analyzeError} />}
        </Space>
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message={t('budgetImport.periodDetected', { month: monthLabel })}
            description={t('budgetImport.periodHelp')}
          />
          <Space wrap>
            <div>
              <Typography.Text type="secondary">{t('budgetImport.month')}</Typography.Text>
              <div>
                <InputNumber
                  min={1}
                  max={12}
                  value={month ?? undefined}
                  onChange={(v) => setMonth(v)}
                  style={{ width: 72 }}
                />
                <InputNumber
                  min={2000}
                  max={2100}
                  value={year ?? undefined}
                  onChange={(v) => setYear(v)}
                  style={{ width: 96, marginInlineStart: 8 }}
                />
              </div>
            </div>
            <Typography.Text type="secondary" style={{ alignSelf: 'end', paddingBottom: 6 }}>
              {t('budgetImport.selectedTotal', {
                count: selected.length,
                total: formatMoney(totalCents, currency),
              })}
            </Typography.Text>
          </Space>

          <Table<Row>
            size="small"
            pagination={false}
            scroll={{ y: 360 }}
            dataSource={rows}
            rowKey="key"
            columns={[
              {
                title: '',
                width: 48,
                render: (_, row) => (
                  <Checkbox
                    checked={row.include}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev!.map((r) => (r.key === row.key ? { ...r, include: e.target.checked } : r)),
                      )
                    }
                  />
                ),
              },
              {
                title: t('common.date'),
                dataIndex: 'date',
                width: 110,
                render: (d: string | null) => d ?? '—',
              },
              {
                title: t('common.label'),
                dataIndex: 'label',
                render: (label: string, row) => (
                  <Input
                    size="small"
                    value={label}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev!.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)),
                      )
                    }
                  />
                ),
              },
              {
                title: t('budget.category'),
                width: 180,
                render: (_, row) => (
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    value={row.categoryId ?? undefined}
                    options={categoryOptions}
                    onChange={(categoryId) =>
                      setRows((prev) =>
                        prev!.map((r) =>
                          r.key === row.key
                            ? {
                                ...r,
                                categoryId,
                                categoryKey:
                                  categories.find((c) => c.id === categoryId)?.iconKey ?? 'other',
                              }
                            : r,
                        ),
                      )
                    }
                  />
                ),
              },
              {
                title: t('budget.amount'),
                width: 120,
                align: 'right',
                render: (_, row) => (
                  <InputNumber
                    size="small"
                    min={0}
                    step={0.01}
                    precision={2}
                    decimalSeparator={i18n.language.startsWith('en') ? '.' : ','}
                    value={row.amountCents / 100}
                    parser={(display) => {
                      const n = Number((display ?? '').replace(/\s/g, '').replace(',', '.'));
                      return Number.isFinite(n) ? n : 0;
                    }}
                    onChange={(v) => {
                      if (v == null || Number.isNaN(Number(v))) return;
                      const euros = typeof v === 'number' ? v : Number(v);
                      if (!Number.isFinite(euros) || euros < 0) return;
                      setRows((prev) =>
                        prev!.map((r) =>
                          r.key === row.key
                            ? { ...r, amountCents: Math.round(euros * 100) }
                            : r,
                        ),
                      );
                    }}
                    style={{ width: '100%' }}
                  />
                ),
              },
            ]}
          />
          {apply.isError && (
            <Alert
              type="error"
              showIcon
              message={
                apply.error instanceof ApiError ? apply.error.message : t('budgetImport.applyError')
              }
            />
          )}
        </Space>
      )}
    </Modal>
  );
}
