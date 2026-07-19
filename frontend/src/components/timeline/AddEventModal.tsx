import { useEffect, useState } from 'react';
import { Modal, Button, Space, Typography, Form, Alert, Descriptions, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ScenarioMemberDTO } from '@finance/shared';
import { useCreateEvent, usePreviewEventImpact } from '../../api/plan';
import { MoneyValue } from '../common/MoneyValue';
import { eventIcon, TIMELINE_ADD_KINDS, type TimelineAddKind } from './eventMeta';
import {
  EventEditorForm,
  buildEventInput,
  type EventEditorFormValues,
} from './EventEditorForm';

interface AddEventModalProps {
  open: boolean;
  onClose: () => void;
  scenarioId: number;
  members: ScenarioMemberDTO[];
  currency: 'EUR' | 'USD' | 'GBP';
  defaultYear?: number;
}

export function AddEventModal({
  open,
  onClose,
  scenarioId,
  members,
  currency,
  defaultYear,
}: AddEventModalProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'pick' | 'form'>('pick');
  const [kind, setKind] = useState<TimelineAddKind | null>(null);
  const [form] = Form.useForm<EventEditorFormValues>();
  const create = useCreateEvent();
  const preview = usePreviewEventImpact();

  useEffect(() => {
    if (!open) {
      setStep('pick');
      setKind(null);
      form.resetFields();
      preview.reset();
    }
  }, [open, form, preview]);

  function pick(type: TimelineAddKind) {
    setKind(type);
    setStep('form');
    form.setFieldsValue({
      type,
      year: defaultYear ?? new Date().getFullYear() + 3,
      depositType: 'percentage',
      depositValue: 30,
      interestRatePct: 3.5,
      termYears: 25,
      purchaseTax: 0,
      legalCosts: 0,
      maintenancePct: 0,
      fundingPrimary: 'available_cash',
      enabled: true,
      destination: 'cash',
      incomeMode: 'replace',
      spendingMode: 'replace',
    });
  }

  function refreshPreview() {
    const values = form.getFieldsValue(true) as EventEditorFormValues;
    if (!values.type || !values.year) return;
    preview.mutate({ scenarioId, input: buildEventInput(values) });
  }

  function handleSubmit(values: EventEditorFormValues) {
    create.mutate({ scenarioId, input: buildEventInput(values) }, { onSuccess: onClose });
  }

  return (
    <Modal
      title={t('timeline.addEvent')}
      open={open}
      onCancel={onClose}
      onOk={step === 'form' ? () => form.submit() : undefined}
      okButtonProps={step === 'form' ? { loading: create.isPending } : { style: { display: 'none' } }}
      destroyOnClose
      width={step === 'pick' ? 520 : 600}
    >
      {step === 'pick' ? (
        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          <Typography.Paragraph type="secondary">{t('timeline.whatHappens')}</Typography.Paragraph>
          {TIMELINE_ADD_KINDS.map((type) => (
            <Button
              key={type}
              block
              size="large"
              icon={eventIcon(type)}
              onClick={() => pick(type)}
              style={{ textAlign: 'left', height: 48 }}
            >
              {t(`timeline.addKinds.${type}`)}
            </Button>
          ))}
        </Space>
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Button type="link" onClick={() => setStep('pick')} style={{ paddingInline: 0 }}>
            ← {t('timeline.backToTypes')}
          </Button>
          <EventEditorForm
            form={form}
            members={members}
            onFinish={handleSubmit}
          />
          <Button onClick={refreshPreview}>{t('timeline.refreshImpact')}</Button>
          {preview.isPending && <Spin size="small" />}
          {preview.data && (
            <div>
              <Typography.Title level={5}>{t('timeline.immediateImpact')}</Typography.Title>
              <Descriptions size="small" column={1} bordered>
                <Descriptions.Item label={t('eventForm.cash')}>
                  <MoneyValue cents={preview.data.cashDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('eventForm.investments')}>
                  <MoneyValue cents={preview.data.investmentsDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('timeline.mortgage')}>
                  <MoneyValue cents={preview.data.mortgageDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('timeline.monthlyPayment')}>
                  <MoneyValue cents={preview.data.monthlyPaymentDeltaCents} currency={currency} signed />
                </Descriptions.Item>
              </Descriptions>
              {preview.data.warnings.map((w) => (
                <Alert key={w} type="warning" showIcon message={w} style={{ marginTop: 8 }} />
              ))}
            </div>
          )}
          {kind && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t(`plan.eventsTypes.${kind}`)}
            </Typography.Text>
          )}
        </Space>
      )}
    </Modal>
  );
}
