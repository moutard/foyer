import { Button, Tooltip } from 'antd';
import type { ButtonProps } from 'antd';
import { CloudUploadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useLlmReady } from '../../api/assistant';

interface ImportStatementButtonProps {
  label: string;
  onClick: () => void;
  type?: ButtonProps['type'];
  size?: ButtonProps['size'];
}

/** Import CTA that stays disabled while Ollama is offline or the model is missing. */
export function ImportStatementButton({ label, onClick, type, size }: ImportStatementButtonProps) {
  const { t } = useTranslation();
  const { disabled, status } = useLlmReady();

  const title = !disabled
    ? undefined
    : !status
      ? t('import.llmChecking')
      : !status.available
        ? t('import.llmOffline')
        : t('import.llmModelMissing', { model: status.model });

  return (
    <Tooltip title={title}>
      <span style={{ display: 'inline-block' }}>
        <Button
          type={type}
          size={size}
          icon={<CloudUploadOutlined />}
          disabled={disabled}
          onClick={onClick}
        >
          {label}
        </Button>
      </span>
    </Tooltip>
  );
}
