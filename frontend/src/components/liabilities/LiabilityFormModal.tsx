import { useEffect } from 'react';
import { Modal, Form, Input, Select, InputNumber, Radio, DatePicker, Alert } from 'antd';
import dayjs from 'dayjs';
import { CURRENCIES } from '@finance/shared';
import type { AssetDTO, CreateLiabilityInput, LiabilityDTO, UpdateLiabilityInput } from '@finance/shared';
import { useCreateLiability, useUpdateLiability } from '../../api/liabilities';

interface LiabilityFormModalProps {
  open: boolean;
  onClose: () => void;
  liability?: LiabilityDTO;
  realEstateAssets: AssetDTO[];
}

interface FormValues {
  name: string;
  kind: LiabilityDTO['kind'];
  currency: LiabilityDTO['currency'];
  currentBalance: number;
  originalAmount?: number;
  interestRatePct?: number;
  startDate?: dayjs.Dayjs;
  termMonths?: number;
  linkedAssetId?: number;
  notes?: string;
}

export function LiabilityFormModal({ open, onClose, liability, realEstateAssets }: LiabilityFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateLiability();
  const updateMutation = useUpdateLiability();
  const isEditing = !!liability;
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (liability) {
      form.setFieldsValue({
        name: liability.name,
        kind: liability.kind,
        currency: liability.currency,
        currentBalance: liability.currentBalanceCents / 100,
        originalAmount: liability.originalAmountCents != null ? liability.originalAmountCents / 100 : undefined,
        interestRatePct: liability.interestRateBps != null ? liability.interestRateBps / 100 : undefined,
        startDate: liability.startDate ? dayjs(liability.startDate) : undefined,
        termMonths: liability.termMonths ?? undefined,
        linkedAssetId: liability.linkedAssetId ?? undefined,
        notes: liability.notes ?? undefined,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ kind: 'mortgage', currency: 'EUR' });
    }
  }, [open, liability, form]);

  function handleSubmit(values: FormValues) {
    const shared = {
      name: values.name,
      currentBalanceCents: Math.round(values.currentBalance * 100),
      originalAmountCents: values.originalAmount != null ? Math.round(values.originalAmount * 100) : null,
      interestRateBps: values.interestRatePct != null ? Math.round(values.interestRatePct * 100) : null,
      startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : null,
      termMonths: values.termMonths ?? null,
      linkedAssetId: values.linkedAssetId ?? null,
      notes: values.notes ?? null,
    };

    if (isEditing) {
      updateMutation.mutate(
        { id: liability!.id, input: shared as UpdateLiabilityInput },
        { onSuccess: onClose },
      );
    } else {
      const input: CreateLiabilityInput = { ...shared, kind: values.kind, currency: values.currency };
      createMutation.mutate(input, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? 'Modifier le crédit' : 'Ajouter un crédit'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
      width={520}
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label="Nom" rules={[{ required: true }]}>
          <Input placeholder="ex: Crédit immobilier - 22 Rue Manin" />
        </Form.Item>

        <Form.Item name="kind" label="Type" rules={[{ required: true }]}>
          <Radio.Group disabled={isEditing} optionType="button">
            <Radio.Button value="mortgage">Crédit immobilier</Radio.Button>
            <Radio.Button value="other">Autre</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="linkedAssetId" label="Bien lié (optionnel)">
          <Select
            allowClear
            placeholder="Aucun bien lié"
            options={realEstateAssets.map((a) => ({ value: a.id, label: a.name }))}
          />
        </Form.Item>

        <Form.Item name="currency" label="Devise" rules={[{ required: true }]}>
          <Select disabled={isEditing} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </Form.Item>

        <Form.Item name="currentBalance" label="Solde restant dû" rules={[{ required: true }]}>
          <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
        </Form.Item>

        <Form.Item name="originalAmount" label="Montant initial (optionnel)">
          <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
        </Form.Item>

        <Form.Item name="interestRatePct" label="Taux d'intérêt % (optionnel)">
          <InputNumber<number> style={{ width: '100%' }} min={0} max={100} step={0.01} precision={2} />
        </Form.Item>

        <Form.Item name="startDate" label="Date de début (optionnel)">
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item name="termMonths" label="Durée en mois (optionnel)">
          <InputNumber<number> style={{ width: '100%' }} min={0} step={1} />
        </Form.Item>

        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} />
        </Form.Item>

        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}
      </Form>
    </Modal>
  );
}
