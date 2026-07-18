import { useEffect } from 'react';
import { Modal, Form, Input, Alert } from 'antd';
import type { FamilyMemberDTO } from '@finance/shared';
import { useCreateFamilyMember, useUpdateFamilyMember } from '../../api/familyMembers';

interface MemberFormModalProps {
  open: boolean;
  onClose: () => void;
  member?: FamilyMemberDTO;
}

interface FormValues {
  firstName: string;
  lastName: string;
}

export function MemberFormModal({ open, onClose, member }: MemberFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateFamilyMember();
  const updateMutation = useUpdateFamilyMember();
  const isEditing = !!member;
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (member) {
      form.setFieldsValue({ firstName: member.firstName, lastName: member.lastName });
    } else {
      form.resetFields();
    }
  }, [open, member, form]);

  function handleSubmit(values: FormValues) {
    if (isEditing) {
      updateMutation.mutate({ id: member!.id, input: values }, { onSuccess: onClose });
    } else {
      createMutation.mutate(values, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? 'Modifier le membre' : 'Ajouter un membre de la famille'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="firstName" label="Prénom" rules={[{ required: true }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="lastName" label="Nom" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}
      </Form>
    </Modal>
  );
}
