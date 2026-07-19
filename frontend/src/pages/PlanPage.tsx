import { useEffect, useMemo, useState } from 'react';
import {
  Card,
  Col,
  Row,
  Typography,
  Button,
  Form,
  InputNumber,
  Input,
  Space,
  Tabs,
  Table,
  Tag,
  Modal,
  Alert,
  Empty,
  Select,
  Dropdown,
  Segmented,
  Spin,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  PlusOutlined,
  ReloadOutlined,
  CopyOutlined,
  MoreOutlined,
  DeleteOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import dayjs from 'dayjs';
import type { ProjectionDTO, ScenarioEventDTO, UpdateScenarioAssumptionsInput } from '@finance/shared';
import {
  useBaselinePlan,
  useCompareProjections,
  useDeleteEvent,
  useDeleteScenario,
  useDuplicateScenario,
  useProjection,
  useUpdateScenarioMeta,
  useReseedPlan,
  useScenario,
  useScenarios,
  useUpdateAssumptions,
} from '../api/plan';
import { ProjectionLineChart, type ProjectionValueBasis } from '../components/plan/ProjectionLineChart';
import { EventFormModal } from '../components/plan/EventFormModal';
import { ScenarioNameModal } from '../components/plan/ScenarioNameModal';
import { ScenarioHypothesisCard } from '../components/plan/ScenarioHypothesisCard';
import { DualMoneyStatistic } from '../components/plan/DualMoneyStatistic';
import { MoneyValue, formatMoney } from '../components/common/MoneyValue';
import { useChartPalette } from '../theme/chartColors';

function deltaCents(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a == null || b == null) {
    return null;
  }
  return b - a;
}

export function PlanPage() {
  const { t, i18n } = useTranslation();
  const { categorical } = useChartPalette();
  const { data: baseline, isLoading: baselineLoading } = useBaselinePlan();
  const { data: summaries = [] } = useScenarios();
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [compareIds, setCompareIds] = useState<number[]>([]);

  useEffect(() => {
    if (selectedId == null && baseline) {
      setSelectedId(baseline.id);
    }
  }, [baseline, selectedId]);

  useEffect(() => {
    if (compareIds.length === 0 && summaries.length >= 2) {
      const baselineId = summaries.find((s) => s.isBaseline)?.id;
      const other = summaries.find((s) => !s.isBaseline)?.id;
      if (baselineId != null && other != null) {
        setCompareIds([baselineId, other]);
      } else if (summaries.length >= 2) {
        setCompareIds([summaries[0]!.id, summaries[1]!.id]);
      }
    }
  }, [summaries, compareIds.length]);

  const { data: scenario, isLoading: scenarioLoading } = useScenario(selectedId);
  const { data: projection, isLoading: projectionLoading } = useProjection(selectedId);
  const { data: compareProjections, isLoading: compareLoading } = useCompareProjections(compareIds);

  const updateAssumptions = useUpdateAssumptions();
  const reseed = useReseedPlan();
  const deleteEvent = useDeleteEvent();
  const duplicate = useDuplicateScenario();
  const updateMeta = useUpdateScenarioMeta();
  const removeScenario = useDeleteScenario();

  const [form] = Form.useForm();
  const [hypothesisForm] = Form.useForm<{ hypothesis: string }>();
  const [eventModal, setEventModal] = useState<{ open: boolean; event?: ScenarioEventDTO }>({
    open: false,
  });
  const [nameModal, setNameModal] = useState<{
    open: boolean;
    mode: 'duplicate' | 'rename';
    defaultName: string;
    defaultHypothesis: string;
  }>({ open: false, mode: 'duplicate', defaultName: '', defaultHypothesis: '' });
  const [expandedYears, setExpandedYears] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState('assumptions');
  const [chartBasis, setChartBasis] = useState<ProjectionValueBasis>('both');
  const [compareChartBasis, setCompareChartBasis] = useState<ProjectionValueBasis>('both');

  useEffect(() => {
    if (!scenario) {
      return;
    }
    const a = scenario.assumptions;
    form.setFieldsValue({
      inflationPct: a.inflationBps / 100,
      salaryGrowthPct: a.salaryGrowthBps / 100,
      investmentReturnPct: a.investmentReturnBps / 100,
      cashReturnPct: a.cashReturnBps / 100,
      annualInvestmentContribution: a.annualInvestmentContributionCents / 100,
      retirementAge: a.retirementAge,
      retirementSpending:
        a.retirementSpendingCents != null ? a.retirementSpendingCents / 100 : undefined,
      projectionEndAge: a.projectionEndAge,
      annualSpendingOverride:
        a.annualSpendingCents != null ? a.annualSpendingCents / 100 : undefined,
      useSpendingOverride: a.annualSpendingCents != null ? 'override' : 'budget',
    });
    hypothesisForm.setFieldsValue({ hypothesis: scenario.hypothesis ?? '' });
  }, [scenario, form, hypothesisForm]);

  const scenarioMenu: MenuProps['items'] = useMemo(() => {
    if (!scenario) {
      return [];
    }
    return [
      {
        key: 'rename',
        icon: <EditOutlined />,
        label: t('plan.renameHypothesis'),
        onClick: () =>
          setNameModal({
            open: true,
            mode: 'rename',
            defaultName: scenario.name,
            defaultHypothesis: scenario.hypothesis ?? '',
          }),
      },
      {
        key: 'duplicate',
        icon: <CopyOutlined />,
        label: `${t('plan.saveAs')}…`,
        onClick: () =>
          setNameModal({
            open: true,
            mode: 'duplicate',
            defaultName: `${scenario.name} ${t('common.copySuffix')}`,
            defaultHypothesis: scenario.hypothesis ?? '',
          }),
      },
      ...(!scenario.isBaseline
        ? [
            {
              key: 'delete',
              icon: <DeleteOutlined />,
              label: t('common.delete'),
              danger: true,
              onClick: () =>
                Modal.confirm({
                  title: t('plan.deleteScenario', { name: scenario.name }),
                  content: t('common.definitive'),
                  okText: t('common.delete'),
                  okButtonProps: { danger: true },
                  onOk: () =>
                    removeScenario.mutate(scenario.id, {
                      onSuccess: () => {
                        const fallback = summaries.find((s) => s.isBaseline)?.id ?? summaries[0]?.id;
                        setSelectedId(fallback);
                      },
                    }),
                }),
            },
          ]
        : []),
    ];
  }, [scenario, removeScenario, summaries, t]);

  if (baselineLoading || scenarioLoading || !scenario) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  function handleSaveAssumptions(values: {
    inflationPct: number;
    salaryGrowthPct: number;
    investmentReturnPct: number;
    cashReturnPct: number;
    annualInvestmentContribution: number;
    retirementAge: number;
    retirementSpending?: number;
    projectionEndAge: number;
    annualSpendingOverride?: number;
    useSpendingOverride: 'budget' | 'override';
  }) {
    const input: UpdateScenarioAssumptionsInput = {
      inflationBps: Math.round(values.inflationPct * 100),
      salaryGrowthBps: Math.round(values.salaryGrowthPct * 100),
      investmentReturnBps: Math.round(values.investmentReturnPct * 100),
      cashReturnBps: Math.round(values.cashReturnPct * 100),
      annualInvestmentContributionCents: Math.round(values.annualInvestmentContribution * 100),
      retirementAge: values.retirementAge,
      retirementSpendingCents:
        values.retirementSpending != null ? Math.round(values.retirementSpending * 100) : null,
      projectionEndAge: values.projectionEndAge,
      annualSpendingCents:
        values.useSpendingOverride === 'override' && values.annualSpendingOverride != null
          ? Math.round(values.annualSpendingOverride * 100)
          : null,
    };
    updateAssumptions.mutate({ scenarioId: scenario!.id, input });
  }

  const currency = scenario.assumptions.displayCurrency;
  const summary = projection?.summary;

  const compareSeries = (compareProjections ?? []).map((p, i) => {
    const meta = summaries.find((s) => s.id === p.scenarioId);
    return {
      key: String(p.scenarioId),
      label: meta?.name ?? t('plan.scenarioN', { id: p.scenarioId }),
      years: p.years,
      color: categorical[i % categorical.length],
    };
  });

  const compareRows = buildCompareRows(compareProjections ?? [], t);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {t('plan.title')}
          </Typography.Title>
          <Typography.Text type="secondary">
            {scenario.isBaseline ? `${t('plan.baseBadge')} · ` : ''}
            {t('plan.snapshotOn', { date: dayjs(scenario.seededAt).format('D MMMM YYYY') })}
          </Typography.Text>
          {scenario.hypothesis && (
            <Typography.Paragraph style={{ marginTop: 6, marginBottom: 0 }} type="secondary">
              {scenario.hypothesis}
            </Typography.Paragraph>
          )}
        </div>
        <Space wrap>
          <Select
            value={selectedId}
            style={{ minWidth: 280 }}
            onChange={(id) => setSelectedId(id)}
            optionLabelProp="label"
            options={summaries.map((s) => ({
              value: s.id,
              label: s.isBaseline ? `${s.name} (${t('plan.baseBadge')})` : s.name,
              hypothesis: s.hypothesis,
            }))}
            optionRender={(option) => (
              <div>
                <div>{option.data.label}</div>
                {option.data.hypothesis ? (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {option.data.hypothesis}
                  </Typography.Text>
                ) : null}
              </div>
            )}
          />
          <Button
            icon={<CopyOutlined />}
            loading={duplicate.isPending}
            onClick={() =>
              setNameModal({
                open: true,
                mode: 'duplicate',
                defaultName: `${scenario.name} ${t('common.copySuffix')}`,
                defaultHypothesis: scenario.hypothesis ?? '',
              })
            }
          >
            {t('plan.saveAs')}
          </Button>
          <Dropdown menu={{ items: scenarioMenu }} trigger={['click']}>
            <Button icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'assumptions',
            label: t('plan.tabs.assumptions'),
            children: (
              <Row gutter={24}>
                <Col xs={24} lg={14}>
                  <Card title={t('plan.hypothesisCard')} style={{ marginBottom: 16 }}>
                    <Form
                      form={hypothesisForm}
                      layout="vertical"
                      onFinish={(values) =>
                        updateMeta.mutate({
                          scenarioId: scenario.id,
                          hypothesis: values.hypothesis?.trim() || null,
                        })
                      }
                    >
                      <Form.Item name="hypothesis" extra={t('plan.hypothesisExtra')}>
                        <Input.TextArea rows={3} placeholder={t('plan.hypothesisPlaceholder')} />
                      </Form.Item>
                      <Button type="primary" htmlType="submit" loading={updateMeta.isPending}>
                        {t('plan.saveHypothesis')}
                      </Button>
                    </Form>
                  </Card>
                  <Card title={t('plan.projectionParams')}>
                    <Form form={form} layout="vertical" onFinish={handleSaveAssumptions}>
                      <Row gutter={16}>
                        <Col span={12}>
                          <Form.Item name="inflationPct" label={t('plan.inflation')} rules={[{ required: true }]}>
                            <InputNumber style={{ width: '100%' }} min={0} max={20} step={0.1} precision={1} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            name="salaryGrowthPct"
                            label={t('plan.salaryGrowth')}
                            rules={[{ required: true }]}
                          >
                            <InputNumber style={{ width: '100%' }} min={0} max={20} step={0.1} precision={1} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            name="investmentReturnPct"
                            label={t('plan.investmentReturn')}
                            rules={[{ required: true }]}
                          >
                            <InputNumber style={{ width: '100%' }} min={-10} max={30} step={0.1} precision={1} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="cashReturnPct" label={t('plan.cashReturn')} rules={[{ required: true }]}>
                            <InputNumber style={{ width: '100%' }} min={-5} max={10} step={0.1} precision={1} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            name="annualInvestmentContribution"
                            label={t('plan.annualContribution')}
                            rules={[{ required: true }]}
                          >
                            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="retirementAge" label={t('plan.retirementAge')} rules={[{ required: true }]}>
                            <InputNumber style={{ width: '100%' }} min={40} max={100} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="retirementSpending" label={t('plan.retirementSpending')}>
                            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            name="projectionEndAge"
                            label={t('plan.projectionEndAge')}
                            rules={[{ required: true }]}
                          >
                            <InputNumber style={{ width: '100%' }} min={50} max={120} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="useSpendingOverride" label={t('plan.spendingReference')}>
                            <Select
                              options={[
                                {
                                  value: 'budget',
                                  label: t('plan.budgetCurrent', {
                                    amount: new Intl.NumberFormat(i18n.language).format(
                                      scenario.seededAnnualSpendingCents / 100,
                                    ),
                                  }),
                                },
                                { value: 'override', label: t('plan.manualOverride') },
                              ]}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            noStyle
                            shouldUpdate={(prev, next) => prev.useSpendingOverride !== next.useSpendingOverride}
                          >
                            {({ getFieldValue }) =>
                              getFieldValue('useSpendingOverride') === 'override' ? (
                                <Form.Item name="annualSpendingOverride" label={t('plan.spendingOverride')}>
                                  <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    step={1000}
                                    precision={0}
                                    addonAfter="€"
                                  />
                                </Form.Item>
                              ) : null
                            }
                          </Form.Item>
                        </Col>
                      </Row>
                      <Button type="primary" htmlType="submit" loading={updateAssumptions.isPending}>
                        {t('plan.saveAssumptions')}
                      </Button>
                    </Form>
                  </Card>
                </Col>

                <Col xs={24} lg={10}>
                  <Card
                    title={t('plan.householdSnapshot')}
                    extra={
                      scenario.isBaseline ? (
                        <Button
                          icon={<ReloadOutlined />}
                          size="small"
                          onClick={() =>
                            Modal.confirm({
                              title: t('plan.reseedTitle'),
                              content: t('plan.reseedBody'),
                              okText: t('plan.reseedOk'),
                              onOk: () => reseed.mutate(),
                            })
                          }
                          loading={reseed.isPending}
                        >
                          {t('plan.reseed')}
                        </Button>
                      ) : undefined
                    }
                  >
                    <Typography.Text type="secondary">{t('plan.members')}</Typography.Text>
                    <ul style={{ paddingLeft: 18, marginTop: 8 }}>
                      {scenario.members.map((m) => (
                        <li key={m.id}>
                          {m.firstName} {m.lastName}
                          {m.annualSalaryCents != null
                            ? ` — ${formatMoney(m.annualSalaryCents, currency, i18n.language)} ${t('plan.perYear')}`
                            : ''}
                        </li>
                      ))}
                    </ul>
                    <Typography.Text type="secondary">{t('plan.balances')}</Typography.Text>
                    <ul style={{ paddingLeft: 18, marginTop: 8 }}>
                      {scenario.balances.map((b) => (
                        <li key={b.id}>
                          {b.name} — <MoneyValue cents={b.amountCents} currency={b.currency} />
                        </li>
                      ))}
                    </ul>
                    <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
                      {t('plan.seededSpending')}{' '}
                      <MoneyValue cents={scenario.seededAnnualSpendingCents} currency={currency} />{' '}
                      {t('plan.perYear')}
                    </Typography.Paragraph>
                  </Card>

                  <Card
                    title={t('plan.events')}
                    style={{ marginTop: 16 }}
                    extra={
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => setEventModal({ open: true })}
                      >
                        {t('plan.addEvent')}
                      </Button>
                    }
                  >
                    {scenario.events.length === 0 ? (
                      <Empty description={t('plan.noEvents')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                    ) : (
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={scenario.events}
                        columns={[
                          { title: t('common.year'), dataIndex: 'year', width: 80 },
                          {
                            title: t('common.type'),
                            dataIndex: 'type',
                            render: (type: string) => (
                              <Tag>{t(`plan.eventsTypes.${type}`, { defaultValue: type })}</Tag>
                            ),
                          },
                          {
                            title: t('common.label'),
                            dataIndex: 'label',
                            render: (v: string | null) => v || t('common.none'),
                          },
                          {
                            key: 'actions',
                            width: 140,
                            render: (_, ev) => (
                              <Space>
                                <Button
                                  type="link"
                                  size="small"
                                  onClick={() => setEventModal({ open: true, event: ev })}
                                >
                                  {t('common.edit')}
                                </Button>
                                <Button
                                  type="link"
                                  size="small"
                                  danger
                                  onClick={() =>
                                    Modal.confirm({
                                      title: t('plan.deleteEvent'),
                                      okText: t('common.delete'),
                                      okButtonProps: { danger: true },
                                      onOk: () =>
                                        deleteEvent.mutate({ scenarioId: scenario.id, eventId: ev.id }),
                                    })
                                  }
                                >
                                  {t('common.delete')}
                                </Button>
                              </Space>
                            ),
                          },
                        ]}
                      />
                    )}
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'results',
            label: t('plan.tabs.results'),
            children: projectionLoading || !projection ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {summary?.ranOutOfLiquidAssets && (
                  <Alert
                    type="warning"
                    showIcon
                    message={t('plan.insolvencyTitle', { year: summary.firstInsolvencyYear })}
                    description={t('plan.insolvencyBody')}
                  />
                )}

                <Row gutter={16}>
                  <Col xs={12} md={6}>
                    <Card>
                      <DualMoneyStatistic
                        title={t('plan.kpiEnd')}
                        todayCents={summary?.netWorthAtEndCents}
                        nominalCents={summary?.netWorthAtEndNominalCents}
                        currency={currency}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card>
                      <DualMoneyStatistic
                        title={t('plan.kpiRetirement')}
                        todayCents={summary?.netWorthAtRetirementCents}
                        nominalCents={summary?.netWorthAtRetirementNominalCents}
                        currency={currency}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card>
                      <DualMoneyStatistic
                        title={t('plan.kpiLiquidAfterHome')}
                        todayCents={summary?.liquidAssetsAfterHomePurchaseCents}
                        nominalCents={summary?.liquidAssetsAfterHomePurchaseNominalCents}
                        currency={currency}
                      />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card>
                      <DualMoneyStatistic
                        title={t('plan.kpiInterest')}
                        todayCents={summary?.totalInterestPaidCents}
                        nominalCents={summary?.totalInterestPaidNominalCents}
                        currency={currency}
                      />
                    </Card>
                  </Col>
                </Row>

                <Card
                  title={t('plan.chartTitle')}
                  extra={
                    <Segmented
                      size="small"
                      value={chartBasis}
                      onChange={(v) => setChartBasis(v as ProjectionValueBasis)}
                      options={[
                        { label: t('plan.chartBoth'), value: 'both' },
                        { label: t('plan.chartConstant'), value: 'real' },
                        { label: t('plan.chartNominal'), value: 'nominal' },
                      ]}
                    />
                  }
                >
                  {projection.years.length > 1 ? (
                    <ProjectionLineChart
                      years={projection.years}
                      currency={currency}
                      valueBasis={chartBasis}
                    />
                  ) : (
                    <Empty description={t('plan.notEnoughYears')} />
                  )}
                </Card>

                <Card title={t('plan.yearDetail')}>
                  <Table
                    rowKey="year"
                    size="small"
                    dataSource={projection.years}
                    pagination={{ pageSize: 15 }}
                    expandable={{
                      expandedRowKeys: expandedYears,
                      onExpandedRowsChange: (keys) => setExpandedYears(keys as number[]),
                      expandedRowRender: (record) => (
                        <Table
                          rowKey={(item, idx) => `${item.kind}-${idx}`}
                          size="small"
                          pagination={false}
                          dataSource={record.lineItems}
                          columns={[
                            { title: t('plan.lineItem'), dataIndex: 'label' },
                            {
                              title: t('plan.amount'),
                              dataIndex: 'amountCents',
                              align: 'right',
                              render: (cents: number) => (
                                <MoneyValue cents={cents} currency={currency} signed />
                              ),
                            },
                          ]}
                        />
                      ),
                    }}
                    columns={[
                      { title: t('common.year'), dataIndex: 'year', width: 80 },
                      { title: t('common.age'), dataIndex: 'age', width: 70 },
                      {
                        title: t('plan.income'),
                        dataIndex: 'incomeCents',
                        render: (c: number) => <MoneyValue cents={c} currency={currency} />,
                      },
                      {
                        title: t('plan.spending'),
                        dataIndex: 'spendingCents',
                        render: (c: number) => <MoneyValue cents={c} currency={currency} />,
                      },
                      {
                        title: t('plan.liquidConst'),
                        dataIndex: 'liquidAssetsCents',
                        render: (c: number) => <MoneyValue cents={c} currency={currency} />,
                      },
                      {
                        title: t('plan.nwConst'),
                        dataIndex: 'netWorthCents',
                        render: (c: number) => (
                          <Typography.Text strong>
                            <MoneyValue cents={c} currency={currency} />
                          </Typography.Text>
                        ),
                      },
                      {
                        title: t('plan.nwNominal'),
                        dataIndex: 'netWorthNominalCents',
                        render: (c: number) => <MoneyValue cents={c} currency={currency} />,
                      },
                    ]}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'compare',
            label: t('plan.tabs.compare'),
            children:
              summaries.length < 2 ? (
                <Card>
                  <Empty
                    description={t('plan.compareEmpty')}
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  >
                    <Button
                      type="primary"
                      icon={<CopyOutlined />}
                      onClick={() =>
                        setNameModal({
                          open: true,
                          mode: 'duplicate',
                          defaultName: `${scenario.name} ${t('common.copySuffix')}`,
                          defaultHypothesis: scenario.hypothesis ?? '',
                        })
                      }
                    >
                      {t('plan.saveCopy')}
                    </Button>
                  </Empty>
                </Card>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  <Card size="small">
                    <Space wrap align="center">
                      <Typography.Text>{t('plan.compareLabel')}</Typography.Text>
                      <Select
                        mode="multiple"
                        style={{ minWidth: 360 }}
                        value={compareIds}
                        onChange={(ids) => setCompareIds(ids.slice(0, 4))}
                        options={summaries.map((s) => ({
                          value: s.id,
                          label: s.isBaseline ? `${s.name} (${t('plan.baseBadge')})` : s.name,
                        }))}
                        placeholder={t('plan.comparePlaceholder')}
                      />
                    </Space>
                  </Card>

                  {compareIds.length < 2 ? (
                    <Alert type="info" showIcon message={t('plan.compareNeedTwo')} />
                  ) : compareLoading || !compareProjections ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
                  ) : (
                    <>
                      <Row gutter={[16, 16]}>
                        {compareIds.map((id, i) => {
                          const meta = summaries.find((s) => s.id === id);
                          if (!meta) {
                            return null;
                          }
                          return (
                            <Col xs={24} md={12} xl={Math.max(6, 24 / compareIds.length)} key={id}>
                              <ScenarioHypothesisCard
                                name={meta.name}
                                hypothesis={meta.hypothesis}
                                isBaseline={meta.isBaseline}
                                color={categorical[i % categorical.length]}
                                assumptionSummary={meta.assumptionSummary}
                                compact
                              />
                            </Col>
                          );
                        })}
                      </Row>
                      <Card
                        title={t('plan.compareChart')}
                        extra={
                          <Segmented
                            size="small"
                            value={compareChartBasis}
                            onChange={(v) => setCompareChartBasis(v as ProjectionValueBasis)}
                            options={[
                              { label: t('plan.chartBoth'), value: 'both' },
                              { label: t('plan.chartConstant'), value: 'real' },
                              { label: t('plan.chartNominal'), value: 'nominal' },
                            ]}
                          />
                        }
                      >
                        <ProjectionLineChart
                          series={compareSeries}
                          currency={currency}
                          valueBasis={compareChartBasis}
                        />
                      </Card>
                      <Card title={t('plan.compareGaps')}>
                        <Table
                          rowKey="metric"
                          size="small"
                          pagination={false}
                          dataSource={compareRows}
                          columns={[
                            { title: t('plan.metric'), dataIndex: 'metric' },
                            ...compareProjections.map((p) => {
                              const meta = summaries.find((s) => s.id === p.scenarioId);
                              return {
                                title: meta?.name ?? t('plan.scenarioN', { id: p.scenarioId }),
                                dataIndex: `s${p.scenarioId}`,
                                render: (cents: number | null) =>
                                  cents == null ? (
                                    t('common.none')
                                  ) : (
                                    <MoneyValue cents={cents} currency={currency} />
                                  ),
                              };
                            }),
                            ...(compareProjections.length === 2
                              ? [
                                  {
                                    title: t('plan.delta'),
                                    dataIndex: 'delta',
                                    render: (cents: number | null) =>
                                      cents == null ? (
                                        t('common.none')
                                      ) : (
                                        <MoneyValue cents={cents} currency={currency} signed />
                                      ),
                                  },
                                ]
                              : []),
                          ]}
                        />
                      </Card>
                    </>
                  )}
                </div>
              ),
          },
        ]}
      />

      <EventFormModal
        open={eventModal.open}
        event={eventModal.event}
        scenarioId={scenario.id}
        members={scenario.members}
        onClose={() => setEventModal({ open: false })}
      />
      <ScenarioNameModal
        open={nameModal.open}
        title={
          nameModal.mode === 'rename' ? t('plan.editScenario') : t('plan.saveAsTitle')
        }
        defaultName={nameModal.defaultName}
        defaultHypothesis={nameModal.defaultHypothesis}
        loading={duplicate.isPending || updateMeta.isPending}
        onCancel={() => setNameModal((s) => ({ ...s, open: false }))}
        onSubmit={({ name, hypothesis }) => {
          if (nameModal.mode === 'rename') {
            updateMeta.mutate(
              { scenarioId: scenario.id, name, hypothesis: hypothesis || null },
              { onSuccess: () => setNameModal((s) => ({ ...s, open: false })) },
            );
            return;
          }
          duplicate.mutate(
            { scenarioId: scenario.id, name, hypothesis: hypothesis || null },
            {
              onSuccess: (created) => {
                setSelectedId(created.id);
                setCompareIds((prev) => {
                  const next = prev.includes(scenario.id)
                    ? [...prev.filter((id) => id !== created.id), created.id].slice(0, 4)
                    : [scenario.id, created.id];
                  return next;
                });
                setNameModal((s) => ({ ...s, open: false }));
              },
            },
          );
        }}
      />
    </div>
  );
}

function buildCompareRows(projections: ProjectionDTO[], t: TFunction) {
  if (projections.length === 0) {
    return [];
  }

  const metrics: Array<{
    metric: string;
    pick: (s: ProjectionDTO['summary']) => number | null;
  }> = [
    {
      metric: t('plan.metrics.endConstant'),
      pick: (s) => s.netWorthAtEndCents,
    },
    {
      metric: t('plan.metrics.endNominal'),
      pick: (s) => s.netWorthAtEndNominalCents,
    },
    {
      metric: t('plan.metrics.retireConstant'),
      pick: (s) => s.netWorthAtRetirementCents,
    },
    {
      metric: t('plan.metrics.retireNominal'),
      pick: (s) => s.netWorthAtRetirementNominalCents,
    },
    {
      metric: t('plan.metrics.liquidConstant'),
      pick: (s) => s.liquidAssetsAfterHomePurchaseCents,
    },
    {
      metric: t('plan.metrics.liquidNominal'),
      pick: (s) => s.liquidAssetsAfterHomePurchaseNominalCents,
    },
    {
      metric: t('plan.metrics.interestConstant'),
      pick: (s) => s.totalInterestPaidCents,
    },
    {
      metric: t('plan.metrics.interestNominal'),
      pick: (s) => s.totalInterestPaidNominalCents,
    },
    {
      metric: t('plan.metrics.minCashConstant'),
      pick: (s) => s.minCashCents,
    },
    {
      metric: t('plan.metrics.minCashNominal'),
      pick: (s) => s.minCashNominalCents,
    },
  ];

  return metrics.map((m) => {
    const row: Record<string, string | number | null> = { metric: m.metric };
    for (const p of projections) {
      row[`s${p.scenarioId}`] = m.pick(p.summary);
    }
    if (projections.length === 2) {
      row.delta = deltaCents(m.pick(projections[0]!.summary), m.pick(projections[1]!.summary));
    }
    return row;
  });
}
