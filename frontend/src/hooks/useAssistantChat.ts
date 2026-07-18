import { useCallback, useRef, useState } from 'react';
import type { ChatMessageDTO } from '@finance/shared';
import { streamAssistantChat } from '../api/assistant';

export function useAssistantChat() {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isStreaming) return;

      const history: ChatMessageDTO[] = [...messages, { role: 'user', content: trimmed }];
      // Add the user message and an empty assistant message we'll stream into.
      setMessages([...history, { role: 'assistant', content: '' }]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const appendToAssistant = (fn: (prev: string) => string) =>
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, content: fn(last.content) };
          }
          return next;
        });

      try {
        await streamAssistantChat(history, {
          signal: controller.signal,
          onToken: (token) => appendToAssistant((prev) => prev + token),
          onError: (message) =>
            appendToAssistant((prev) => (prev ? prev : `⚠️ ${message}`)),
          onDone: () => {},
        });
      } catch {
        appendToAssistant((prev) => (prev ? prev : "⚠️ L'assistant local est indisponible."));
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, isStreaming],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsStreaming(false);
  }, []);

  return { messages, isStreaming, send, stop, reset };
}
