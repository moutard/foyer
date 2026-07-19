import { Form, Input, InputNumber, Select, Switch, Radio, Space, Typography } from 'antd';
import type { FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import type {
  CreateScenarioEventInput,
  ScenarioEventDTO,
  ScenarioEventType,
  ScenarioMemberDTO,
} from '@finance/shared';
import { TIMELINE_EVENT_TYPES } from './eventMeta';

export interface EventEditorFormValues {
  type: ScenarioEventType;
  year: number;
  title?: string;
  description?: string;
  enabled?: boolean;
  purchasePrice?: number;
  depositType?: 'percentage' | 'amount';
  depositValue?: number;
  interestRatePct?: number;
  termYears?: number;
  purchaseTax?: number;
  legalCosts?: number;
  maintenancePct?: number;
  fundingPrimary?: 'available_cash' | 'investment_portfolio';
  allowEmergencyFund?: boolean;
  scenarioMemberId?: number;
  retirementAge?: number;
  incomeAfterRetirement?: number;
  incomeMode?: 'replace' | 'increase_by' | 'decrease_by';
  annualAmount?: number;
  spendingMode?: 'replace' | 'increase_by' | 'decrease_by';
  amount?: number;
  destination?: 'cash' | 'investment';
  contribution?: number;
  spouseScenarioMemberId?: number;
  jointTaxation?: boolean;
  seededBy?: 'onboarding';
}

interface EventEditorFormProps {
  form: FormInstance<EventEditorFormValues>;
  members: ScenarioMemberDTO[];
  /** When editing, lock type. */
  lockType?: boolean;
  showEnabled?: boolean;
  onFinish?: (values: EventEditorFormValues) => void;
}

export function fillEventForm(form: FormInstance<EventEditorFormValues>, event: ScenarioEventDTO) {
  const p = event.payload as Record<string, number | string | boolean | undefined>;
  const depositType =
    p.depositType === 'amount' || p.depositType === 'percentage'
      ? p.depositType
      : 'percentage';
  form.setFieldsValue({
    type: event.type,
    year: event.year,
    title: event.title ?? event.label ?? undefined,
    description: event.description ?? undefined,
    enabled: event.enabled,
    purchasePrice: p.purchasePriceCents != null ? Number(p.purchasePriceCents) / 100 : undefined,
    depositType,
    depositValue:
      depositType === 'amount'
        ? p.depositValue != null
          ? Number(p.depositValue) / 100
          : undefined
        : p.depositValue != null
          ? Number(p.depositValue) / 100
          : p.depositPctBps != null
            ? Number(p.depositPctBps) / 100
            : 30,
    interestRatePct: p.interestRateBps != null ? Number(p.interestRateBps) / 100 : undefined,
    termYears:
      p.termYears != null
        ? Number(p.termYears)
        : p.termMonths != null
          ? Number(p.termMonths) / 12
          : undefined,
    purchaseTax: p.purchaseTaxCents != null ? Number(p.purchaseTaxCents) / 100 : 0,
    legalCosts: p.legalAndMovingCostsCents != null ? Number(p.legalAndMovingCostsCents) / 100 : 0,
    maintenancePct: p.annualMaintenanceBps != null ? Number(p.annualMaintenanceBps) / 100 : 0,
    fundingPrimary: Array.isArray(p.fundingOrder)
      ? (p.fundingOrder[0] as 'available_cash' | 'investment_portfolio')
      : 'available_cash',
    allowEmergencyFund: Boolean(p.allowEmergencyFund),
    scenarioMemberId: p.scenarioMemberId != null ? Number(p.scenarioMemberId) : undefined,
    retirementAge: p.retirementAge != null ? Number(p.retirementAge) : undefined,
    incomeAfterRetirement:
      p.incomeAfterRetirementAnnualCents != null
        ? Number(p.incomeAfterRetirementAnnualCents) / 100
        : undefined,
    incomeMode: (p.mode as EventEditorFormValues['incomeMode']) ?? 'replace',
    annualAmount:
      p.annualAmountCents != null
        ? Number(p.annualAmountCents) / 100
        : p.annualSpendingCents != null
          ? Number(p.annualSpendingCents) / 100
          : undefined,
    spendingMode: (p.mode as EventEditorFormValues['spendingMode']) ?? 'replace',
    amount: p.amountCents != null ? Number(p.amountCents) / 100 : undefined,
    destination:
      p.destination === 'investment' || p.source === 'investments' ? 'investment' : 'cash',
    contribution:
      p.annualInvestmentContributionCents != null
        ? Number(p.annualInvestmentContributionCents) / 100
        : undefined,
    spouseScenarioMemberId:
      p.spouseScenarioMemberId != null ? Number(p.spouseScenarioMemberId) : undefined,
    jointTaxation: p.jointTaxation != null ? Boolean(p.jointTaxation) : true,
    seededBy: p.seededBy === 'onboarding' ? 'onboarding' : undefined,
  });
}

export function buildEventInput(values: EventEditorFormValues): CreateScenarioEventInput {
  const title = values.title?.trim() || null;
  const base = {
    type: values.type,
    year: values.year,
    title,
    label: title,
    description: values.description?.trim() || null,
    enabled: values.enabled ?? true,
  };

  switch (values.type) {
    case 'home_purchase': {
      const depositType = values.depositType ?? 'percentage';
      return {
        ...base,
        payload: {
          purchasePriceCents: Math.round((values.purchasePrice ?? 0) * 100),
          depositType,
          depositValue:
            depositType === 'amount'
              ? Math.round((values.depositValue ?? 0) * 100)
              : Math.round((values.depositValue ?? 30) * 100),
          interestRateBps: Math.round((values.interestRatePct ?? 3.5) * 100),
          termYears: values.termYears ?? 25,
          purchaseTaxCents: Math.round((values.purchaseTax ?? 0) * 100),
          legalAndMovingCostsCents: Math.round((values.legalCosts ?? 0) * 100),
          annualMaintenanceBps: Math.round((values.maintenancePct ?? 0) * 100),
          fundingOrder:
            values.fundingPrimary === 'investment_portfolio'
              ? ['investment_portfolio', 'available_cash']
              : ['available_cash', 'investment_portfolio'],
          allowEmergencyFund: values.allowEmergencyFund ?? false,
        },
      };
    }
    case 'retirement':
      return {
        ...base,
        payload: {
          scenarioMemberId: values.scenarioMemberId,
          retirementAge: values.retirementAge,
          incomeAfterRetirementAnnualCents:
            values.incomeAfterRetirement != null
              ? Math.round(values.incomeAfterRetirement * 100)
              : undefined,
        },
      };
    case 'income_change':
      return {
        ...base,
        payload: {
          scenarioMemberId: values.scenarioMemberId,
          mode: values.incomeMode ?? 'replace',
          annualAmountCents: Math.round((values.annualAmount ?? 0) * 100),
          ...(values.seededBy ? { seededBy: values.seededBy } : {}),
        },
      };
    case 'spending_change':
      return {
        ...base,
        payload: {
          mode: values.spendingMode ?? 'replace',
          annualAmountCents: Math.round((values.annualAmount ?? 0) * 100),
          recurring: true,
        },
      };
    case 'one_time_income':
    case 'one_time_expense':
    case 'inheritance':
      return {
        ...base,
        payload: {
          amountCents: Math.round((values.amount ?? 0) * 100),
          destination: values.destination ?? 'cash',
          source: values.destination === 'investment' ? 'investments' : 'cash',
        },
      };
    case 'investment_contribution_change':
      return {
        ...base,
        payload: {
          annualInvestmentContributionCents: Math.round((values.contribution ?? 0) * 100),
        },
      };
    case 'marriage':
      return {
        ...base,
        payload: {
          spouseScenarioMemberId: values.spouseScenarioMemberId,
          jointTaxation: values.jointTaxation ?? true,
          ...(values.seededBy ? { seededBy: values.seededBy } : {}),
        },
      };
    default:
      return { ...base, payload: {} };
  }
}

export function EventEditorForm({ form, members, lockType, showEnabled, onFinish }: EventEditorFormProps) {
  const { t } = useTranslation();
  const type = Form.useWatch('type', form);

  const memberOptions = members.map((m) => ({ value: m.id, label: `${m.firstName} ${m.lastName}` }));

  return (
    <Form form={form} layout="vertical" onFinish={onFinish}>
      <Form.Item name="type" label={t('common.type')} rules={[{ required: true }]}>
        <Select
          disabled={lockType}
          options={TIMELINE_EVENT_TYPES.map((value) => ({
            value,
            label: t(`plan.eventsTypes.${value}`, { defaultValue: value }),
          }))}
        />
      </Form.Item>
      <Form.Item name="year" label={t('common.year')} rules={[{ required: true }]}>
        <InputNumber style={{ width: '100%' }} min={2000} max={2200} />
      </Form.Item>
      <Form.Item name="title" label={t('timeline.eventTitle')}>
        <Input placeholder={t('common.optional')} />
      </Form.Item>
      <Form.Item name="description" label={t('timeline.description')}>
        <Input.TextArea rows={2} placeholder={t('common.optional')} />
      </Form.Item>
      {showEnabled && (
        <Form.Item name="enabled" label={t('timeline.enabled')} valuePropName="checked">
          <Switch />
        </Form.Item>
      )}
      <Form.Item name="seededBy" hidden>
        <Input />
      </Form.Item>

      {type === 'home_purchase' && (
        <>
          <Form.Item name="purchasePrice" label={t('eventForm.purchasePrice')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={10000} precision={0} addonAfter="€" />
          </Form.Item>
          <Form.Item name="depositType" label={t('timeline.depositType')} rules={[{ required: true }]}>
            <Radio.Group optionType="button">
              <Radio.Button value="percentage">{t('timeline.depositPercent')}</Radio.Button>
              <Radio.Button value="amount">{t('timeline.depositAmount')}</Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="depositValue" label={t('eventForm.depositPct')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={1} precision={0} />
          </Form.Item>
          <Form.Item name="interestRatePct" label={t('eventForm.interestRate')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} max={20} step={0.1} precision={2} />
          </Form.Item>
          <Form.Item name="termYears" label={t('eventForm.termYears')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={1} max={40} step={1} />
          </Form.Item>
          <Space style={{ width: '100%' }} size={12}>
            <Form.Item name="purchaseTax" label={t('timeline.purchaseTax')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
            </Form.Item>
            <Form.Item name="legalCosts" label={t('timeline.legalCosts')} style={{ flex: 1 }}>
              <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
            </Form.Item>
          </Space>
          <Form.Item name="maintenancePct" label={t('timeline.maintenancePct')}>
            <InputNumber style={{ width: '100%' }} min={0} max={10} step={0.1} precision={2} addonAfter="%" />
          </Form.Item>
          <Form.Item name="fundingPrimary" label={t('timeline.fundingOrder')}>
            <Select
              options={[
                { value: 'available_cash', label: t('timeline.fundingCash') },
                { value: 'investment_portfolio', label: t('timeline.fundingInvestments') },
              ]}
            />
          </Form.Item>
          <Form.Item name="allowEmergencyFund" label={t('timeline.allowEmergencyFund')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: -8 }}>
            {t('timeline.emergencyFundHelp')}
          </Typography.Paragraph>
        </>
      )}

      {type === 'retirement' && (
        <>
          <Form.Item name="scenarioMemberId" label={t('timeline.member')}>
            <Select allowClear options={memberOptions} placeholder={t('timeline.allMembers')} />
          </Form.Item>
          <Form.Item name="retirementAge" label={t('plan.retirementAge')}>
            <InputNumber style={{ width: '100%' }} min={40} max={100} />
          </Form.Item>
          <Form.Item name="incomeAfterRetirement" label={t('timeline.incomeAfterRetirement')}>
            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
          </Form.Item>
        </>
      )}

      {type === 'income_change' && (
        <>
          <Form.Item name="scenarioMemberId" label={t('timeline.member')}>
            <Select allowClear options={memberOptions} placeholder={t('timeline.allMembers')} />
          </Form.Item>
          <Form.Item name="incomeMode" label={t('timeline.changeMode')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'replace', label: t('timeline.modeReplace') },
                { value: 'increase_by', label: t('timeline.modeIncrease') },
                { value: 'decrease_by', label: t('timeline.modeDecrease') },
              ]}
            />
          </Form.Item>
          <Form.Item name="annualAmount" label={t('timeline.annualAmount')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
          </Form.Item>
        </>
      )}

      {type === 'spending_change' && (
        <>
          <Form.Item name="spendingMode" label={t('timeline.changeMode')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'replace', label: t('timeline.modeReplace') },
                { value: 'increase_by', label: t('timeline.modeIncrease') },
                { value: 'decrease_by', label: t('timeline.modeDecrease') },
              ]}
            />
          </Form.Item>
          <Form.Item name="annualAmount" label={t('timeline.annualAmount')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
          </Form.Item>
        </>
      )}

      {(type === 'one_time_income' || type === 'one_time_expense' || type === 'inheritance') && (
        <>
          <Form.Item name="amount" label={t('eventForm.amount')} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
          </Form.Item>
          <Form.Item name="destination" label={t('timeline.destination')}>
            <Select
              options={[
                { value: 'cash', label: t('eventForm.cash') },
                { value: 'investment', label: t('eventForm.investments') },
              ]}
            />
          </Form.Item>
        </>
      )}

      {type === 'investment_contribution_change' && (
        <Form.Item name="contribution" label={t('timeline.annualContribution')} rules={[{ required: true }]}>
          <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
        </Form.Item>
      )}

      {type === 'marriage' && (
        <>
          <Form.Item name="spouseScenarioMemberId" label={t('timeline.spouse')}>
            <Select allowClear options={memberOptions} placeholder={t('timeline.spousePlaceholder')} />
          </Form.Item>
          <Form.Item name="jointTaxation" label={t('timeline.jointTaxation')} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: -8 }}>
            {t('timeline.jointTaxationHelp')}
          </Typography.Paragraph>
        </>
      )}
    </Form>
  );
}
