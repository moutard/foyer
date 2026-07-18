import { useEffect } from 'react';
import { Modal, Form, Input, Alert, Avatar } from 'antd';
import type { FamilyMemberDTO } from '@finance/shared';
import { useCreateFamilyMember, useUpdateFamilyMember } from '../../api/familyMembers';
import { AVATARS, avatarUrl } from '../common/avatars';
import { BRAND_PRIMARY } from '../../theme/chartColors';

interface MemberFormModalProps {
  open: boolean;
  onClose: () => void;
  member?: FamilyMemberDTO;
}

interface FormValues {
  firstName: string;
  lastName: string;
  avatar?: string | null;
}

function AvatarPicker({ value, onChange }: { value?: string | null; onChange?: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
      {AVATARS.map((key) => {
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange?.(key)}
            style={{
              padding: 0,
              border: `2px solid ${selected ? BRAND_PRIMARY : 'transparent'}`,
              borderRadius: '50%',
              background: 'none',
              cursor: 'pointer',
              lineHeight: 0,
              boxShadow: selected ? `0 0 0 2px ${BRAND_PRIMARY}22` : undefined,
            }}
          >
            <Avatar src={avatarUrl(key)} size={52} />
          </button>
        );
      })}
    </div>
  );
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
      form.setFieldsValue({
        firstName: member.firstName,
        lastName: member.lastName,
        avatar: member.avatar,
      });
    } else {
      form.resetFields();
    }
  }, [open, member, form]);

  function handleSubmit(values: FormValues) {
    const input = { ...values, avatar: values.avatar ?? null };
    if (isEditing) {
      updateMutation.mutate({ id: member!.id, input }, { onSuccess: onClose });
    } else {
      createMutation.mutate(input, { onSuccess: onClose });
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
        <Form.Item name="avatar" label="Avatar">
          <AvatarPicker />
        </Form.Item>
        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}
      </Form>
    </Modal>
  );
}
