import { useEffect } from 'react';
import { Modal, Form, Input } from 'antd';
import { useTranslation } from 'react-i18next';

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
  confirmLabel,
  loading,
  showHypothesis = true,
  onCancel,
  onSubmit,
}: ScenarioNameModalProps) {
  const { t } = useTranslation();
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
      okText={confirmLabel ?? t('common.save')}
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
          label={t('common.name')}
          rules={[{ required: true, message: t('scenarioName.nameRequired') }, { max: 120 }]}
        >
          <Input autoFocus />
        </Form.Item>
        {showHypothesis && (
          <Form.Item
            name="hypothesis"
            label={t('scenarioName.hypothesis')}
            extra={t('scenarioName.hypothesisExtra')}
            rules={[{ max: 2000 }]}
          >
            <Input.TextArea rows={3} placeholder={t('scenarioName.hypothesisPlaceholder')} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
