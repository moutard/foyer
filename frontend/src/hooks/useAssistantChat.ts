import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ChatMessageDTO } from '@finance/shared';
import { fetchConversation, streamAssistantChat } from '../api/assistant';

export function useAssistantChat() {
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();

  const appendToAssistant = useCallback(
    (fn: (prev: string) => string) =>
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === 'assistant') {
          next[next.length - 1] = { ...last, content: fn(last.content) };
        }
        return next;
      }),
    [],
  );

  const send = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isStreaming) return;

      setMessages((prev) => [...prev, { role: 'user', content: trimmed }, { role: 'assistant', content: '' }]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamAssistantChat(
          { conversationId: conversationId ?? undefined, content: trimmed },
          {
            signal: controller.signal,
            onConversationId: (id) => setConversationId(id),
            onToken: (token) => appendToAssistant((prev) => prev + token),
            onError: (message) => appendToAssistant((prev) => (prev ? prev : `⚠️ ${message}`)),
            onDone: () => {},
          },
        );
      } catch {
        appendToAssistant((prev) => (prev ? prev : "⚠️ L'assistant local est indisponible."));
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
        // Refresh the history list (title/updatedAt may have changed or been created).
        queryClient.invalidateQueries({ queryKey: ['assistant', 'conversations'] });
      }
    },
    [conversationId, isStreaming, appendToAssistant, queryClient],
  );

  const loadConversation = useCallback(async (id: number) => {
    abortRef.current?.abort();
    const detail = await fetchConversation(id);
    setConversationId(detail.id);
    setMessages(detail.messages);
    setIsStreaming(false);
  }, []);

  const newConversation = useCallback(() => {
    abortRef.current?.abort();
    setConversationId(null);
    setMessages([]);
    setIsStreaming(false);
  }, []);

  return { conversationId, messages, isStreaming, send, loadConversation, newConversation };
}
