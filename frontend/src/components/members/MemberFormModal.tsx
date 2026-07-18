import { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Alert, Avatar, DatePicker, Space } from 'antd';
import dayjs from 'dayjs';
import { CURRENCIES } from '@finance/shared';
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
  dateOfBirth?: dayjs.Dayjs | null;
  annualSalary?: number | null;
  salaryCurrency?: FamilyMemberDTO['salaryCurrency'];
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
        dateOfBirth: member.dateOfBirth ? dayjs(member.dateOfBirth) : null,
        annualSalary: member.annualSalaryCents != null ? member.annualSalaryCents / 100 : null,
        salaryCurrency: member.salaryCurrency ?? 'EUR',
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ salaryCurrency: 'EUR' });
    }
  }, [open, member, form]);

  function handleSubmit(values: FormValues) {
    const input = {
      firstName: values.firstName,
      lastName: values.lastName,
      avatar: values.avatar ?? null,
      dateOfBirth: values.dateOfBirth ? values.dateOfBirth.format('YYYY-MM-DD') : null,
      annualSalaryCents: values.annualSalary != null ? Math.round(values.annualSalary * 100) : null,
      salaryCurrency: values.annualSalary != null ? (values.salaryCurrency ?? 'EUR') : null,
    };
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
      width={520}
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="firstName" label="Prénom" rules={[{ required: true }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="lastName" label="Nom" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item name="dateOfBirth" label="Date de naissance">
          <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
        </Form.Item>
        <Form.Item label="Salaire annuel brut">
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item name="annualSalary" noStyle>
              <InputNumber<number> style={{ width: '70%' }} min={0} step={1000} precision={0} />
            </Form.Item>
            <Form.Item name="salaryCurrency" noStyle>
              <Select style={{ width: '30%' }} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            </Form.Item>
          </Space.Compact>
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
