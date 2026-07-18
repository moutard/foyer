import { useQuery } from '@tanstack/react-query';
import type { AssistantStatusDTO, ChatMessageDTO } from '@finance/shared';
import { api } from './client';

export function useAssistantStatus() {
  return useQuery({
    queryKey: ['assistant', 'status'],
    queryFn: () => api.get<AssistantStatusDTO>('/assistant/status'),
    staleTime: 30_000,
  });
}

export interface StreamHandlers {
  onToken: (token: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}

/**
 * Streams a chat completion from the local assistant. Reads the SSE body chunk
 * by chunk and dispatches tokens as they arrive.
 */
export async function streamAssistantChat(messages: ChatMessageDTO[], handlers: StreamHandlers) {
  const response = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ messages }),
    signal: handlers.signal,
  });

  if (!response.ok || !response.body) {
    handlers.onError("Impossible de contacter l'assistant local.");
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let streaming = true;

  while (streaming) {
    const { done, value } = await reader.read();
    if (done) {
      streaming = false;
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const event of events) {
      const line = event.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      try {
        const data = JSON.parse(payload) as { token?: string; error?: string; done?: boolean };
        if (data.token) handlers.onToken(data.token);
        if (data.error) handlers.onError(data.error);
        if (data.done) handlers.onDone();
      } catch {
        // ignore malformed chunk
      }
    }
  }
  handlers.onDone();
}
