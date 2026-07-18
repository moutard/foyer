import { useState } from 'react';
import {
  Row,
  Col,
  Card,
  Typography,
  Button,
  Spin,
  Empty,
  Segmented,
  Space,
  Dropdown,
  Modal,
  List,
} from 'antd';
import type { MenuProps } from 'antd';
import { PlusOutlined, MoreOutlined } from '@ant-design/icons';
import type { BudgetCategoryDTO, BudgetLineDTO } from '@finance/shared';
import { useBudget, useDeleteBudgetCategory, useDeleteBudgetLine } from '../api/budget';
import { BudgetDonutChart } from '../components/budget/BudgetDonutChart';
import { BudgetCategoryModal } from '../components/budget/BudgetCategoryModal';
import { BudgetLineModal } from '../components/budget/BudgetLineModal';
import { BUDGET_ICON_MAP } from '../components/budget/budgetIcons';
import { MoneyValue } from '../components/common/MoneyValue';

type DisplayMode = 'monthly' | 'annual';

export function BudgetPage() {
  const { data: budget, isLoading } = useBudget();
  const deleteCategory = useDeleteBudgetCategory();
  const deleteLine = useDeleteBudgetLine();

  const [mode, setMode] = useState<DisplayMode>('monthly');
  const [categoryModal, setCategoryModal] = useState<{ open: boolean; category?: BudgetCategoryDTO }>({
    open: false,
  });
  const [lineModal, setLineModal] = useState<{
    open: boolean;
    categoryId?: number;
    line?: BudgetLineDTO;
  }>({ open: false });
  const [expandedId, setExpandedId] = useState<number | null>(null);

  if (isLoading || !budget) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const totalCents = mode === 'monthly' ? budget.monthlyTotalCents : budget.annualTotalCents;

  function categoryMenu(category: BudgetCategoryDTO): MenuProps['items'] {
    return [
      {
        key: 'add',
        label: 'Ajouter une dépense',
        onClick: () => setLineModal({ open: true, categoryId: category.id }),
      },
      { key: 'edit', label: 'Modifier', onClick: () => setCategoryModal({ open: true, category }) },
      {
        key: 'delete',
        label: 'Supprimer',
        danger: true,
        onClick: () =>
          Modal.confirm({
            title: `Supprimer « ${category.name} » ?`,
            content: 'Les dépenses de cette catégorie seront également supprimées.',
            okText: 'Supprimer',
            okButtonProps: { danger: true },
            onOk: () => deleteCategory.mutate(category.id),
          }),
      },
    ];
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Budget
          </Typography.Title>
          <Typography.Text type="secondary">
            Dépenses récurrentes du foyer — base pour le plan financier
          </Typography.Text>
        </div>
        <Space>
          <Segmented
            value={mode}
            onChange={(v) => setMode(v as DisplayMode)}
            options={[
              { label: 'Mensuel', value: 'monthly' },
              { label: 'Annuel', value: 'annual' },
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCategoryModal({ open: true })}>
            Catégorie
          </Button>
          <Button
            icon={<PlusOutlined />}
            onClick={() => setLineModal({ open: true })}
            disabled={budget.categories.length === 0}
          >
            Dépense
          </Button>
        </Space>
      </div>

      <Row gutter={24}>
        <Col xs={24} lg={14}>
          <Card>
            {budget.categories.length === 0 ? (
              <Empty description="Aucune catégorie" />
            ) : (
              <List
                dataSource={budget.categories}
                renderItem={(category) => {
                  const amount =
                    mode === 'monthly' ? category.monthlyTotalCents : category.annualTotalCents;
                  const expanded = expandedId === category.id;
                  return (
                    <div key={category.id}>
                      <List.Item
                        style={{ cursor: 'pointer', padding: '14px 4px' }}
                        onClick={() => setExpandedId(expanded ? null : category.id)}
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
                          description={`${Math.round(category.pctOfTotal * 100)}% · ${category.lines.length} dépense${
                            category.lines.length !== 1 ? 's' : ''
                          }`}
                        />
                        <Typography.Text strong>
                          <MoneyValue cents={amount} currency={budget.displayCurrency} />
                        </Typography.Text>
                      </List.Item>
                      {expanded && category.lines.length > 0 && (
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
                                {line.label || 'Sans libellé'}
                                {line.recurrence === 'annual' ? ' (annuel)' : ''}
                              </Typography.Text>
                              <Space>
                                <MoneyValue
                                  cents={mode === 'monthly' ? line.monthlyAmountCents : line.annualAmountCents}
                                  currency={budget.displayCurrency}
                                />
                                <Button
                                  type="link"
                                  size="small"
                                  onClick={() => setLineModal({ open: true, line })}
                                >
                                  Modifier
                                </Button>
                                <Button
                                  type="link"
                                  size="small"
                                  danger
                                  onClick={() =>
                                    Modal.confirm({
                                      title: 'Supprimer cette dépense ?',
                                      okText: 'Supprimer',
                                      okButtonProps: { danger: true },
                                      onOk: () => deleteLine.mutate(line.id),
                                    })
                                  }
                                >
                                  Supprimer
                                </Button>
                              </Space>
                            </div>
                          ))}
                        </div>
                      )}
                      {expanded && category.lines.length === 0 && (
                        <div style={{ padding: '0 8px 16px 56px' }}>
                          <Typography.Text type="secondary">Aucune dépense — </Typography.Text>
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setLineModal({ open: true, categoryId: category.id })}
                          >
                            en ajouter une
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
              <MoneyValue cents={totalCents} currency={budget.displayCurrency} />
            </Typography.Title>
            <Typography.Text type="secondary">
              Total des dépenses {mode === 'monthly' ? 'mensuelles' : 'annuelles'}
            </Typography.Text>
            <div style={{ marginTop: 16 }}>
              {totalCents > 0 ? (
                <BudgetDonutChart
                  categories={budget.categories}
                  currency={budget.displayCurrency}
                  mode={mode}
                />
              ) : (
                <Empty description="Ajoutez des dépenses pour voir la répartition" style={{ padding: 40 }} />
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
        defaultCurrency={budget.displayCurrency}
        onClose={() => setLineModal({ open: false })}
      />
    </div>
  );
}
