import { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Alert } from 'antd';
import type { CreateScenarioEventInput, ScenarioEventDTO, ScenarioEventType } from '@finance/shared';
import { useCreateEvent, useUpdateEvent } from '../../api/plan';

const EVENT_OPTIONS: Array<{ value: ScenarioEventType; label: string }> = [
  { value: 'buy_home', label: 'Achat immobilier' },
  { value: 'retire', label: 'Départ à la retraite' },
  { value: 'stop_working', label: "Arrêt d'activité" },
  { value: 'one_time_income', label: 'Revenu ponctuel' },
  { value: 'one_time_expense', label: 'Dépense ponctuelle' },
  { value: 'spending_change', label: 'Changement de dépenses' },
];

interface EventFormModalProps {
  open: boolean;
  onClose: () => void;
  scenarioId: number;
  event?: ScenarioEventDTO;
}

interface FormValues {
  type: ScenarioEventType;
  year: number;
  label?: string;
  purchasePrice?: number;
  depositPct?: number;
  interestRatePct?: number;
  termYears?: number;
  amount?: number;
  annualSpending?: number;
  source?: 'cash' | 'investments';
}

export function EventFormModal({ open, onClose, scenarioId, event }: EventFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const isEditing = !!event;
  const isPending = createMutation.isPending || updateMutation.isPending;
  const type = Form.useWatch('type', form);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (event) {
      const payload = event.payload as Record<string, number | string | undefined>;
      form.setFieldsValue({
        type: event.type,
        year: event.year,
        label: event.label ?? undefined,
        purchasePrice:
          payload.purchasePriceCents != null ? Number(payload.purchasePriceCents) / 100 : undefined,
        depositPct: payload.depositPctBps != null ? Number(payload.depositPctBps) / 100 : undefined,
        interestRatePct:
          payload.interestRateBps != null ? Number(payload.interestRateBps) / 100 : undefined,
        termYears: payload.termMonths != null ? Number(payload.termMonths) / 12 : undefined,
        amount: payload.amountCents != null ? Number(payload.amountCents) / 100 : undefined,
        annualSpending:
          payload.annualSpendingCents != null ? Number(payload.annualSpendingCents) / 100 : undefined,
        source: (payload.source as 'cash' | 'investments' | undefined) ?? 'cash',
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        type: 'buy_home',
        year: new Date().getFullYear() + 3,
        depositPct: 30,
        interestRatePct: 3.5,
        termYears: 25,
        source: 'cash',
      });
    }
  }, [open, event, form]);

  function buildPayload(values: FormValues): CreateScenarioEventInput['payload'] {
    switch (values.type) {
      case 'buy_home':
        return {
          purchasePriceCents: Math.round((values.purchasePrice ?? 0) * 100),
          depositPctBps: Math.round((values.depositPct ?? 30) * 100),
          interestRateBps: Math.round((values.interestRatePct ?? 3.5) * 100),
          termMonths: Math.round((values.termYears ?? 25) * 12),
        };
      case 'one_time_income':
      case 'one_time_expense':
        return {
          amountCents: Math.round((values.amount ?? 0) * 100),
          source: values.source ?? 'cash',
        };
      case 'spending_change':
        return {
          annualSpendingCents: Math.round((values.annualSpending ?? 0) * 100),
        };
      case 'retire':
      case 'stop_working':
      default:
        return {};
    }
  }

  function handleSubmit(values: FormValues) {
    const input: CreateScenarioEventInput = {
      type: values.type,
      year: values.year,
      label: values.label ?? null,
      payload: buildPayload(values),
    };
    if (isEditing) {
      updateMutation.mutate({ scenarioId, eventId: event!.id, input }, { onSuccess: onClose });
    } else {
      createMutation.mutate({ scenarioId, input }, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? "Modifier l'événement" : 'Ajouter un événement'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
      width={520}
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="type" label="Type" rules={[{ required: true }]}>
          <Select options={EVENT_OPTIONS} disabled={isEditing} />
        </Form.Item>
        <Form.Item name="year" label="Année" rules={[{ required: true }]}>
          <InputNumber style={{ width: '100%' }} min={2000} max={2200} />
        </Form.Item>
        <Form.Item name="label" label="Libellé">
          <Input placeholder="Optionnel" />
        </Form.Item>

        {type === 'buy_home' && (
          <>
            <Form.Item name="purchasePrice" label="Prix d'achat" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={0} step={10000} precision={0} addonAfter="€" />
            </Form.Item>
            <Form.Item name="depositPct" label="Apport (%)" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={0} max={100} step={1} precision={0} />
            </Form.Item>
            <Form.Item name="interestRatePct" label="Taux d'intérêt (%)" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={0} max={20} step={0.1} precision={2} />
            </Form.Item>
            <Form.Item name="termYears" label="Durée (années)" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={1} max={40} step={1} />
            </Form.Item>
          </>
        )}

        {(type === 'one_time_income' || type === 'one_time_expense') && (
          <>
            <Form.Item name="amount" label="Montant" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
            </Form.Item>
            <Form.Item name="source" label="Source / destination">
              <Select
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'investments', label: 'Investissements' },
                ]}
              />
            </Form.Item>
          </>
        )}

        {type === 'spending_change' && (
          <Form.Item name="annualSpending" label="Nouvelles dépenses annuelles" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} step={1000} precision={0} addonAfter="€" />
          </Form.Item>
        )}

        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}
      </Form>
    </Modal>
  );
}
