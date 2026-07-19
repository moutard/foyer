import { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Radio, Alert } from 'antd';
import { useTranslation } from 'react-i18next';
import { CURRENCIES } from '@finance/shared';
import type { BudgetCategoryDTO, BudgetLineDTO } from '@finance/shared';
import { useCreateBudgetLine, useUpdateBudgetLine } from '../../api/budget';

interface BudgetLineModalProps {
  open: boolean;
  onClose: () => void;
  categories: BudgetCategoryDTO[];
  categoryId?: number;
  line?: BudgetLineDTO;
  /** When set, the line belongs to that month (not the recurring plan). */
  monthId?: number | null;
  defaultCurrency: string;
}

interface FormValues {
  categoryId: number;
  label?: string;
  amount: number;
  currency: BudgetLineDTO['currency'];
  recurrence: BudgetLineDTO['recurrence'];
  notes?: string;
}

export function BudgetLineModal({
  open,
  onClose,
  categories,
  categoryId,
  line,
  monthId = null,
  defaultCurrency,
}: BudgetLineModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateBudgetLine();
  const updateMutation = useUpdateBudgetLine();
  const isEditing = !!line;
  const isPending = createMutation.isPending || updateMutation.isPending;
  const isMonthBudget = monthId != null || line?.monthId != null;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (line) {
      form.setFieldsValue({
        categoryId: line.categoryId,
        label: line.label ?? undefined,
        amount: line.amountCents / 100,
        currency: line.currency,
        recurrence: line.recurrence,
        notes: line.notes ?? undefined,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        categoryId: categoryId ?? categories[0]?.id,
        currency: defaultCurrency as BudgetLineDTO['currency'],
        recurrence: 'monthly',
      });
    }
  }, [open, line, categoryId, categories, defaultCurrency, form]);

  function handleSubmit(values: FormValues) {
    const shared = {
      categoryId: values.categoryId,
      label: values.label ?? null,
      amountCents: Math.round(values.amount * 100),
      currency: values.currency,
      recurrence: isMonthBudget ? ('monthly' as const) : values.recurrence,
      notes: values.notes ?? null,
    };
    if (isEditing) {
      updateMutation.mutate({ id: line!.id, input: shared }, { onSuccess: onClose });
    } else {
      createMutation.mutate({ ...shared, monthId }, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? t('budget.editLine') : t('budget.addLine')}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="categoryId" label={t('budget.category')} rules={[{ required: true }]}>
          <Select options={categories.map((c) => ({ value: c.id, label: c.name }))} />
        </Form.Item>
        <Form.Item name="label" label={t('common.label')}>
          <Input placeholder={t('budget.labelPlaceholder')} />
        </Form.Item>
        <Form.Item name="amount" label={t('budget.amount')} rules={[{ required: true }]}>
          <InputNumber<number> style={{ width: '100%' }} min={0} step={10} precision={2} />
        </Form.Item>
        <Form.Item name="currency" label={t('common.currency')} rules={[{ required: true }]}>
          <Select options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </Form.Item>
        {!isMonthBudget && (
          <Form.Item name="recurrence" label={t('budget.recurrence')} rules={[{ required: true }]}>
            <Radio.Group optionType="button">
              <Radio.Button value="monthly">{t('budget.monthly')}</Radio.Button>
              <Radio.Button value="annual">{t('budget.annual')}</Radio.Button>
            </Radio.Group>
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
