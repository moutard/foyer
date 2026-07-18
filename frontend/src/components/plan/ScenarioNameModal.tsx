import { useEffect } from 'react';
import { Modal, Form, Input } from 'antd';

export interface ScenarioNameModalValues {
  name: string;
  hypothesis: string;
}

interface ScenarioNameModalProps {
  open: boolean;
  title: string;
  defaultName: string;
  defaultHypothesis?: string | null;
  confirmLabel?: string;
  loading?: boolean;
  /** When true, hypothesis field is shown (save-as / edit meta). */
  showHypothesis?: boolean;
  onCancel: () => void;
  onSubmit: (values: ScenarioNameModalValues) => void;
}

export function ScenarioNameModal({
  open,
  title,
  defaultName,
  defaultHypothesis,
  confirmLabel = 'Enregistrer',
  loading,
  showHypothesis = true,
  onCancel,
  onSubmit,
}: ScenarioNameModalProps) {
  const [form] = Form.useForm<ScenarioNameModalValues>();

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: defaultName,
        hypothesis: defaultHypothesis ?? '',
      });
    }
  }, [open, defaultName, defaultHypothesis, form]);

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={confirmLabel}
      okButtonProps={{ loading }}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(v) =>
          onSubmit({
            name: v.name.trim(),
            hypothesis: (v.hypothesis ?? '').trim(),
          })
        }
      >
        <Form.Item
          name="name"
          label="Nom"
          rules={[{ required: true, message: 'Indiquez un nom' }, { max: 120 }]}
        >
          <Input autoFocus />
        </Form.Item>
        {showHypothesis && (
          <Form.Item
            name="hypothesis"
            label="Hypothèse"
            extra="Décrivez ce que ce scénario teste (ex. achat en 2029 avec 30 % d'apport)."
            rules={[{ max: 2000 }]}
          >
            <Input.TextArea rows={3} placeholder="ex. Achat maison 500 k€ en 2029, apport 30 %" />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
