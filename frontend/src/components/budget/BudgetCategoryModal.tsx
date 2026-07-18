import { useEffect } from 'react';
import { Modal, Form, Input, Select, Alert } from 'antd';
import type { BudgetCategoryDTO, BudgetIconKey } from '@finance/shared';
import { useCreateBudgetCategory, useUpdateBudgetCategory } from '../../api/budget';
import { BUDGET_ICON_OPTIONS } from './budgetIcons';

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
      title={isEditing ? 'Modifier la catégorie' : 'Ajouter une catégorie'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label="Nom" rules={[{ required: true }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="iconKey" label="Icône" rules={[{ required: true }]}>
          <Select options={BUDGET_ICON_OPTIONS} />
        </Form.Item>
        <Form.Item name="color" label="Couleur" rules={[{ required: true }]}>
          <Input type="color" style={{ width: 80, padding: 2 }} />
        </Form.Item>
        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}
      </Form>
    </Modal>
  );
}
