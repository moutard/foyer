import { Modal, Form, Input, Alert } from 'antd';
import type { AttachCredentialsInput, FamilyMemberDTO } from '@finance/shared';
import { useAttachCredentials } from '../../api/familyMembers';

interface CredentialsModalProps {
  open: boolean;
  onClose: () => void;
  member?: FamilyMemberDTO;
}

export function CredentialsModal({ open, onClose, member }: CredentialsModalProps) {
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
      title={`Créer un accès pour ${member?.firstName ?? ''}`}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: attachMutation.isPending }}
      destroyOnClose
    >
      <Form<AttachCredentialsInput> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="username" label="Identifiant" rules={[{ required: true, min: 3 }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item
          name="password"
          label="Mot de passe"
          rules={[{ required: true, min: 8, message: 'Au moins 8 caractères' }]}
        >
          <Input.Password />
        </Form.Item>
        {attachMutation.isError && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de la création de l'accès" />
        )}
      </Form>
    </Modal>
  );
}
