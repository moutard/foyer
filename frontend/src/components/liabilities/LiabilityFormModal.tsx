import { useEffect } from 'react';
import { Modal, Form, Input, Select, InputNumber, Radio, DatePicker, Alert } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { CURRENCIES } from '@finance/shared';
import type {
  AssetDTO,
  CreateLiabilityInput,
  LiabilityDTO,
  LiabilityRepaymentType,
  UpdateLiabilityInput,
} from '@finance/shared';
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
  repaymentType: LiabilityRepaymentType;
  currentBalance: number;
  originalAmount?: number;
  interestRatePct?: number;
  startDate?: dayjs.Dayjs;
  dueDate?: dayjs.Dayjs;
  termMonths?: number;
  linkedAssetId?: number;
  notes?: string;
}

export function LiabilityFormModal({ open, onClose, liability, realEstateAssets }: LiabilityFormModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateLiability();
  const updateMutation = useUpdateLiability();
  const isEditing = !!liability;
  const isPending = createMutation.isPending || updateMutation.isPending;
  const repaymentType = Form.useWatch('repaymentType', form) ?? 'amortising';

  useEffect(() => {
    if (!open) {
      return;
    }
    if (liability) {
      form.setFieldsValue({
        name: liability.name,
        kind: liability.kind,
        currency: liability.currency,
        repaymentType: liability.repaymentType,
        currentBalance: liability.currentBalanceCents / 100,
        originalAmount: liability.originalAmountCents != null ? liability.originalAmountCents / 100 : undefined,
        interestRatePct: liability.interestRateBps != null ? liability.interestRateBps / 100 : undefined,
        startDate: liability.startDate ? dayjs(liability.startDate) : undefined,
        dueDate: liability.dueDate ? dayjs(liability.dueDate) : undefined,
        termMonths: liability.termMonths ?? undefined,
        linkedAssetId: liability.linkedAssetId ?? undefined,
        notes: liability.notes ?? undefined,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        kind: 'mortgage',
        currency: 'EUR',
        repaymentType: 'amortising',
      });
    }
  }, [open, liability, form]);

  function handleSubmit(values: FormValues) {
    const shared = {
      name: values.name,
      kind: values.kind,
      repaymentType: values.repaymentType,
      currentBalanceCents: Math.round(values.currentBalance * 100),
      originalAmountCents: values.originalAmount != null ? Math.round(values.originalAmount * 100) : null,
      interestRateBps: values.interestRatePct != null ? Math.round(values.interestRatePct * 100) : null,
      startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : null,
      dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : null,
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
      const input: CreateLiabilityInput = { ...shared, currency: values.currency };
      createMutation.mutate(input, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? t('liabilityForm.editTitle') : t('liabilityForm.addTitle')}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
      width={520}
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label={t('common.name')} rules={[{ required: true }]}>
          <Input placeholder={t('liabilityForm.namePlaceholder')} />
        </Form.Item>

        <Form.Item name="kind" label={t('common.type')} rules={[{ required: true }]}>
          <Radio.Group optionType="button">
            <Radio.Button value="mortgage">{t('liabilities.mortgage')}</Radio.Button>
            <Radio.Button value="loan">{t('liabilities.loan')}</Radio.Button>
            <Radio.Button value="other">{t('liabilities.other')}</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="repaymentType" label={t('liabilities.repayment')} rules={[{ required: true }]}>
          <Radio.Group optionType="button">
            <Radio.Button value="amortising">{t('liabilities.amortising')}</Radio.Button>
            <Radio.Button value="fixed_due_date">{t('liabilities.fixedDueDate')}</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="linkedAssetId" label={t('liabilityForm.linkedOptional')}>
          <Select
            allowClear
            placeholder={t('liabilityForm.noLinked')}
            options={realEstateAssets.map((a) => ({ value: a.id, label: a.name }))}
          />
        </Form.Item>

        <Form.Item name="currency" label={t('common.currency')} rules={[{ required: true }]}>
          <Select disabled={isEditing} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </Form.Item>

        <Form.Item name="currentBalance" label={t('liabilities.balance')} rules={[{ required: true }]}>
          <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
        </Form.Item>

        <Form.Item name="originalAmount" label={`${t('liabilityForm.originalAmount')} (${t('common.optional')})`}>
          <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
        </Form.Item>

        {repaymentType === 'fixed_due_date' ? (
          <Form.Item
            name="dueDate"
            label={t('liabilityForm.dueDate')}
            rules={[{ required: true, message: t('liabilityForm.dueDateRequired') }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        ) : (
          <>
            <Form.Item
              name="interestRatePct"
              label={`${t('liabilityForm.interestRatePct')} (${t('common.optional')})`}
            >
              <InputNumber<number> style={{ width: '100%' }} min={0} max={100} step={0.01} precision={2} />
            </Form.Item>

            <Form.Item name="startDate" label={`${t('liabilityForm.startDate')} (${t('common.optional')})`}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item name="termMonths" label={`${t('liabilityForm.termMonths')} (${t('common.optional')})`}>
              <InputNumber<number> style={{ width: '100%' }} min={0} step={1} />
            </Form.Item>
          </>
        )}

        {repaymentType === 'fixed_due_date' && (
          <Form.Item
            name="interestRatePct"
            label={`${t('liabilityForm.interestRatePct')} (${t('common.optional')})`}
          >
            <InputNumber<number> style={{ width: '100%' }} min={0} max={100} step={0.01} precision={2} />
          </Form.Item>
        )}

        <Form.Item name="notes" label={t('common.notes')}>
          <Input.TextArea rows={2} />
        </Form.Item>

        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message={t('common.saveError')} />
        )}
      </Form>
    </Modal>
  );
}
