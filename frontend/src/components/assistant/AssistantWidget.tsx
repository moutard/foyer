import { useEffect, useRef, useState } from 'react';
import {
  FloatButton,
  Drawer,
  Input,
  Button,
  Typography,
  Alert,
  Space,
  Spin,
  Tag,
  List,
  Empty,
} from 'antd';
import {
  MessageOutlined,
  SendOutlined,
  PlusOutlined,
  HistoryOutlined,
  RobotOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';
import { useAssistantStatus, useConversations, useDeleteConversation } from '../../api/assistant';
import { useAssistantChat } from '../../hooks/useAssistantChat';
import { useChartPalette } from '../../theme/chartColors';

export function AssistantWidget() {
  const { t } = useTranslation();
  const { primary } = useChartPalette();
  const suggestionsRaw = t('assistant.suggestions', { returnObjects: true });
  const suggestions = Array.isArray(suggestionsRaw) ? (suggestionsRaw as string[]) : [];
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const { data: status } = useAssistantStatus();
  const { data: conversations = [] } = useConversations();
  const deleteConversation = useDeleteConversation();
  const { conversationId, messages, isStreaming, send, loadConversation, newConversation } = useAssistantChat();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function handleSend(text: string) {
    if (!text.trim() || isStreaming) return;
    setInput('');
    void send(text);
  }

  const unavailable = status && !status.available;
  const modelMissing = status?.available && !status.modelReady;

  return (
    <>
      <FloatButton
        icon={<MessageOutlined />}
        type="primary"
        tooltip={t('assistant.title')}
        onClick={() => setOpen(true)}
        style={{ insetInlineEnd: 24, insetBlockEnd: 24 }}
      />
      <Drawer
        title={
          <Space>
            <RobotOutlined style={{ color: primary }} />
            <span>{t('assistant.title')}</span>
            {status && (
              <Tag color={status.available ? 'green' : 'default'} style={{ marginInlineStart: 4 }}>
                {status.available ? status.model : t('assistant.offline')}
              </Tag>
            )}
          </Space>
        }
        extra={
          <Space>
            <Button size="small" icon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)}>
              {t('assistant.history')}
            </Button>
            <Button size="small" type="primary" ghost icon={<PlusOutlined />} onClick={newConversation}>
              {t('assistant.new')}
            </Button>
          </Space>
        }
        width={480}
        open={open}
        onClose={() => setOpen(false)}
        styles={{ body: { display: 'flex', flexDirection: 'column', padding: 0 } }}
      >
        <div style={{ padding: 16, borderBottom: '1px solid #f0f0f0' }}>
          {unavailable && (
            <Alert type="warning" showIcon message={t('assistant.offlineAlert')} />
          )}
          {modelMissing && (
            <Alert
              type="info"
              showIcon
              message={t('assistant.modelAlert', { model: status?.model })}
            />
          )}
          {!unavailable && !modelMissing && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('assistant.disclaimer')}
            </Typography.Text>
          )}
        </div>

        <div ref={scrollRef} style={{ flex: 1, overflow: 'auto', padding: 16 }}>
          {messages.length === 0 ? (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              <Typography.Text type="secondary">{t('assistant.ideas')}</Typography.Text>
              {suggestions.map((s) => (
                <Button
                  key={s}
                  block
                  style={{ textAlign: 'left', height: 'auto', whiteSpace: 'normal', padding: '8px 12px' }}
                  onClick={() => handleSend(s)}
                >
                  {s}
                </Button>
              ))}
            </Space>
          ) : (
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              {messages.map((msg, i) => (
                <ChatBubble
                  key={i}
                  role={msg.role}
                  content={msg.content}
                  streaming={isStreaming && i === messages.length - 1}
                />
              ))}
            </Space>
          )}
        </div>

        <div style={{ padding: 16, borderTop: '1px solid #f0f0f0' }}>
          <Space.Compact style={{ width: '100%' }}>
            <Input.TextArea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistant.placeholder')}
              autoSize={{ minRows: 1, maxRows: 4 }}
              onPressEnter={(e) => {
                if (!e.shiftKey) {
                  e.preventDefault();
                  handleSend(input);
                }
              }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={isStreaming}
              onClick={() => handleSend(input)}
            />
          </Space.Compact>
        </div>

        <Drawer
          title={t('assistant.conversations')}
          width={400}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          styles={{ body: { padding: 0 } }}
        >
          {conversations.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t('assistant.noConversations')}
              style={{ marginTop: 48 }}
            />
          ) : (
            <List
              dataSource={conversations}
              renderItem={(c) => (
                <List.Item
                  style={{
                    cursor: 'pointer',
                    paddingInline: 16,
                    background: c.id === conversationId ? '#eaf1fb' : undefined,
                  }}
                  onClick={() => {
                    void loadConversation(c.id);
                    setHistoryOpen(false);
                  }}
                  actions={[
                    <Button
                      key="del"
                      type="text"
                      icon={<DeleteOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (c.id === conversationId) newConversation();
                        deleteConversation.mutate(c.id);
                      }}
                    />,
                  ]}
                >
                  <List.Item.Meta
                    title={c.title}
                    description={dayjs(c.updatedAt).format('D MMM YYYY, HH:mm')}
                  />
                </List.Item>
              )}
            />
          )}
        </Drawer>
      </Drawer>
    </>
  );
}

function ChatBubble({ role, content, streaming }: { role: string; content: string; streaming: boolean }) {
  const { primary, bubble } = useChartPalette();
  const isUser = role === 'user';
  return (
    <div style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
      <div
        style={{
          maxWidth: '85%',
          padding: '10px 14px',
          borderRadius: 12,
          background: isUser ? primary : bubble,
          color: isUser ? '#fff' : 'inherit',
        }}
      >
        {isUser ? (
          <span style={{ whiteSpace: 'pre-wrap' }}>{content}</span>
        ) : content ? (
          <div className="assistant-markdown">
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
        ) : streaming ? (
          <Spin size="small" />
        ) : null}
      </div>
    </div>
  );
}
