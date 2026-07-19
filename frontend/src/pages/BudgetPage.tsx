import { useMemo, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Typography,
  Button,
  Empty,
  Segmented,
  Space,
  Dropdown,
  Modal,
  List,
  Select,
  Spin,
  ConfigProvider,
} from 'antd';
import { useBrand } from '../theme/useBrand';
import type { MenuProps } from 'antd';
import { PlusOutlined, MoreOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { BudgetCategoryDTO, BudgetLineDTO } from '@finance/shared';
import {
  useBudget,
  useBudgetAverage,
  useBudgetMonths,
  useDeleteBudgetCategory,
  useDeleteBudgetLine,
  type BudgetScope,
} from '../api/budget';
import { BudgetDonutChart } from '../components/budget/BudgetDonutChart';
import { BudgetCategoryModal } from '../components/budget/BudgetCategoryModal';
import { BudgetLineModal } from '../components/budget/BudgetLineModal';
import { ImportBudgetStatementModal } from '../components/budget/ImportBudgetStatementModal';
import { BUDGET_ICON_MAP } from '../components/budget/budgetIcons';
import { ImportStatementButton } from '../components/common/ImportStatementButton';
import { MoneyValue } from '../components/common/MoneyValue';

type DisplayMode = 'monthly' | 'annual';

export function BudgetPage() {
  const { t, i18n } = useTranslation();
  const brand = useBrand();
  const [scope, setScope] = useState<BudgetScope>('plan');
  const [mode, setMode] = useState<DisplayMode>('monthly');
  const { data: budget, isLoading } = useBudget(scope);
  const { data: months = [] } = useBudgetMonths();
  const useAverageAnnual = mode === 'annual' && scope === 'plan' && months.length > 0;
  const { data: averageBudget, isLoading: averageLoading } = useBudgetAverage(useAverageAnnual);
  const deleteCategory = useDeleteBudgetCategory();
  const deleteLine = useDeleteBudgetLine();

  const [importOpen, setImportOpen] = useState(false);
  const [categoryModal, setCategoryModal] = useState<{ open: boolean; category?: BudgetCategoryDTO }>({
    open: false,
  });
  const [lineModal, setLineModal] = useState<{
    open: boolean;
    categoryId?: number;
    line?: BudgetLineDTO;
  }>({ open: false });
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const monthOptions = useMemo(() => {
    const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR';
    return [
      { value: 'plan' as const, label: t('budget.planVersion') },
      ...months.map((m) => ({
        value: m.id,
        label: new Date(m.year, m.month - 1, 1).toLocaleDateString(locale, {
          month: 'long',
          year: 'numeric',
        }),
      })),
    ];
  }, [months, t, i18n.language]);

  if (isLoading || !budget || (useAverageAnnual && averageLoading && !averageBudget)) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const isPlan = scope === 'plan';
  // Annual on the recurring plan = average of imported months (×12). Otherwise annualize the scope.
  const displayBudget = useAverageAnnual && averageBudget ? averageBudget : budget;
  const totalCents =
    mode === 'monthly'
      ? displayBudget.monthlyTotalCents
      : displayBudget.annualTotalCents || displayBudget.monthlyTotalCents * 12;
  const monthId = isPlan ? null : scope;

  function categoryMenu(category: BudgetCategoryDTO): MenuProps['items'] {
    return [
      {
        key: 'add',
        label: t('budget.addExpense'),
        onClick: () => setLineModal({ open: true, categoryId: category.id }),
      },
      { key: 'edit', label: t('common.edit'), onClick: () => setCategoryModal({ open: true, category }) },
      {
        key: 'delete',
        label: t('common.delete'),
        danger: true,
        onClick: () =>
          Modal.confirm({
            title: t('budget.deleteCategoryTitle', { name: category.name }),
            content: t('budget.deleteCategoryBody'),
            okText: t('common.delete'),
            okButtonProps: { danger: true },
            onOk: () => deleteCategory.mutate(category.id),
          }),
      },
    ];
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {t('budget.title')}
          </Typography.Title>
          <Typography.Text type="secondary">
            {isPlan ? t('budget.subtitle') : t('budget.monthSubtitle')}
          </Typography.Text>
        </div>
        <Space wrap>
          <Select
            value={scope === 'plan' ? 'plan' : scope}
            style={{ minWidth: 200 }}
            options={monthOptions}
            onChange={(value) => setScope(value === 'plan' ? 'plan' : Number(value))}
          />
          <ImportStatementButton label={t('budgetImport.cta')} onClick={() => setImportOpen(true)} />
          <ConfigProvider
            theme={{
              components: {
                Segmented: {
                  itemSelectedBg: brand.primary,
                  itemSelectedColor: '#ffffff',
                  trackBg: brand.dark ? '#2c231c' : '#ffffff',
                },
              },
            }}
          >
            <Segmented
              value={mode}
              onChange={(v) => setMode(v as DisplayMode)}
              options={[
                { label: t('budget.monthly'), value: 'monthly' },
                { label: t('budget.annual'), value: 'annual' },
              ]}
            />
          </ConfigProvider>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCategoryModal({ open: true })}>
            {t('budget.category')}
          </Button>
          <Button
            icon={<PlusOutlined />}
            onClick={() => setLineModal({ open: true })}
            disabled={budget.categories.length === 0}
          >
            {t('budget.expense')}
          </Button>
        </Space>
      </div>

      <Row gutter={24}>
        <Col xs={24} lg={14}>
          <Card>
            {displayBudget.categories.length === 0 ? (
              <Empty description={t('budget.noCategories')} />
            ) : (
              <List
                dataSource={displayBudget.categories}
                renderItem={(category) => {
                  const amount =
                    mode === 'monthly'
                      ? category.monthlyTotalCents
                      : category.annualTotalCents || category.monthlyTotalCents * 12;
                  const expanded = expandedId === category.id;
                  const canExpand = !useAverageAnnual;
                  return (
                    <div key={category.id}>
                      <List.Item
                        style={{ cursor: canExpand ? 'pointer' : 'default', padding: '14px 4px' }}
                        onClick={() => canExpand && setExpandedId(expanded ? null : category.id)}
                        actions={[
                          <Dropdown key="menu" menu={{ items: categoryMenu(category) }} trigger={['click']}>
                            <Button
                              type="text"
                              icon={<MoreOutlined />}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </Dropdown>,
                        ]}
                      >
                        <List.Item.Meta
                          avatar={
                            <div
                              style={{
                                width: 40,
                                height: 40,
                                borderRadius: '50%',
                                background: category.color,
                                color: '#fff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 18,
                              }}
                            >
                              {BUDGET_ICON_MAP[category.iconKey]}
                            </div>
                          }
                          title={<Typography.Text strong>{category.name}</Typography.Text>}
                          description={
                            useAverageAnnual
                              ? `${Math.round(category.pctOfTotal * 100)}% · ${t('budget.averagedAcrossMonths', { count: months.length })}`
                              : `${Math.round(category.pctOfTotal * 100)}% · ${t('budget.expenseCount', { count: category.lines.length })}`
                          }
                        />
                        <Typography.Text strong>
                          <MoneyValue
                            cents={amount}
                            currency={displayBudget.displayCurrency}
                            fractionDigits={2}
                          />
                        </Typography.Text>
                      </List.Item>
                      {canExpand && expanded && category.lines.length > 0 && (
                        <div style={{ padding: '0 8px 12px 56px' }}>
                          {category.lines.map((line) => (
                            <div
                              key={line.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '6px 0',
                                borderTop: '1px solid #f0f0f0',
                              }}
                            >
                              <Typography.Text type="secondary">
                                {line.label || t('budget.noLabel')}
                                {line.recurrence === 'annual' ? ` ${t('budget.annualSuffix')}` : ''}
                              </Typography.Text>
                              <Space>
                                <MoneyValue
                                  cents={
                                    mode === 'monthly'
                                      ? line.monthlyAmountCents
                                      : line.annualAmountCents || line.monthlyAmountCents * 12
                                  }
                                  currency={displayBudget.displayCurrency}
                                  fractionDigits={2}
                                />
                                <Button
                                  type="link"
                                  size="small"
                                  onClick={() => setLineModal({ open: true, line })}
                                >
                                  {t('common.edit')}
                                </Button>
                                <Button
                                  type="link"
                                  size="small"
                                  danger
                                  onClick={() =>
                                    Modal.confirm({
                                      title: t('budget.deleteLineTitle'),
                                      okText: t('common.delete'),
                                      okButtonProps: { danger: true },
                                      onOk: () => deleteLine.mutate(line.id),
                                    })
                                  }
                                >
                                  {t('common.delete')}
                                </Button>
                              </Space>
                            </div>
                          ))}
                        </div>
                      )}
                      {canExpand && expanded && category.lines.length === 0 && (
                        <div style={{ padding: '0 8px 16px 56px' }}>
                          <Typography.Text type="secondary">{t('budget.noExpenses')} </Typography.Text>
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setLineModal({ open: true, categoryId: category.id })}
                          >
                            {t('budget.addOne')}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card style={{ textAlign: 'center' }}>
            <Typography.Title level={2} style={{ marginBottom: 4 }}>
              <MoneyValue cents={totalCents} currency={displayBudget.displayCurrency} />
            </Typography.Title>
            <Typography.Text type="secondary">
              {mode === 'monthly'
                ? t('budget.totalMonthly')
                : useAverageAnnual
                  ? t('budget.totalAnnualAverage')
                  : t('budget.totalAnnual')}
            </Typography.Text>
            <div style={{ marginTop: 16 }}>
              {totalCents > 0 ? (
                <BudgetDonutChart
                  categories={displayBudget.categories}
                  currency={displayBudget.displayCurrency}
                  mode={mode}
                />
              ) : (
                <Empty description={t('budget.emptyChart')} style={{ padding: 40 }} />
              )}
            </div>
          </Card>
        </Col>
      </Row>

      <BudgetCategoryModal
        open={categoryModal.open}
        category={categoryModal.category}
        onClose={() => setCategoryModal({ open: false })}
      />
      <BudgetLineModal
        open={lineModal.open}
        categories={budget.categories}
        categoryId={lineModal.categoryId}
        line={lineModal.line}
        monthId={monthId}
        defaultCurrency={displayBudget.displayCurrency}
        onClose={() => setLineModal({ open: false })}
      />
      <ImportBudgetStatementModal
        open={importOpen}
        categories={budget.categories}
        onClose={() => setImportOpen(false)}
        onApplied={(id) => setScope(id)}
      />
    </div>
  );
}
