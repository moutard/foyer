import { useEffect } from 'react';
import { Modal, Form, Input, Select, Alert } from 'antd';
import { useTranslation } from 'react-i18next';
import type { BudgetCategoryDTO, BudgetIconKey } from '@finance/shared';
import { useCreateBudgetCategory, useUpdateBudgetCategory } from '../../api/budget';
import { getBudgetIconOptions } from './budgetIcons';

interface BudgetCategoryModalProps {
  open: boolean;
  onClose: () => void;
  category?: BudgetCategoryDTO;
}

interface FormValues {
  name: string;
  iconKey: BudgetIconKey;
  color: string;
}

export function BudgetCategoryModal({ open, onClose, category }: BudgetCategoryModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateBudgetCategory();
  const updateMutation = useUpdateBudgetCategory();
  const isEditing = !!category;
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (category) {
      form.setFieldsValue({
        name: category.name,
        iconKey: category.iconKey,
        color: category.color,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ iconKey: 'other', color: '#868E96' });
    }
  }, [open, category, form]);

  function handleSubmit(values: FormValues) {
    if (isEditing) {
      updateMutation.mutate({ id: category!.id, input: values }, { onSuccess: onClose });
    } else {
      createMutation.mutate(values, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? t('budget.editCategory') : t('budget.addCategory')}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label={t('common.name')} rules={[{ required: true }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="iconKey" label={t('budget.icon')} rules={[{ required: true }]}>
          <Select options={getBudgetIconOptions(t)} />
        </Form.Item>
        <Form.Item name="color" label={t('budget.color')} rules={[{ required: true }]}>
          <Input type="color" style={{ width: 80, padding: 2 }} />
        </Form.Item>
        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message={t('common.saveError')} />
        )}
      </Form>
    </Modal>
  );
}
