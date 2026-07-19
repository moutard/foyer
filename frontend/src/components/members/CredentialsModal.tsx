import { Modal, Form, Input, Alert } from 'antd';
import { useTranslation } from 'react-i18next';
import type { AttachCredentialsInput, FamilyMemberDTO } from '@finance/shared';
import { useAttachCredentials } from '../../api/familyMembers';

interface CredentialsModalProps {
  open: boolean;
  onClose: () => void;
  member?: FamilyMemberDTO;
}

export function CredentialsModal({ open, onClose, member }: CredentialsModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<AttachCredentialsInput>();
  const attachMutation = useAttachCredentials();

  function handleSubmit(values: AttachCredentialsInput) {
    if (!member) {
      return;
    }
    attachMutation.mutate(
      { id: member.id, input: values },
      {
        onSuccess: () => {
          form.resetFields();
          onClose();
        },
      },
    );
  }

  return (
    <Modal
      title={t('family.credentialsTitle', { name: member?.firstName ?? '' })}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: attachMutation.isPending }}
      destroyOnClose
    >
      <Form<AttachCredentialsInput> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="username" label={t('login.username')} rules={[{ required: true, min: 3 }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('login.password')}
          rules={[{ required: true, min: 8, message: t('login.passwordMin') }]}
        >
          <Input.Password />
        </Form.Item>
        {attachMutation.isError && <Alert type="error" showIcon message={t('family.credentialsError')} />}
      </Form>
    </Modal>
  );
}
