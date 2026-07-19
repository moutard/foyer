import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AssistantStatusDTO,
  ConversationDetailDTO,
  ConversationSummaryDTO,
} from '@finance/shared';
import { api } from './client';

export function useAssistantStatus() {
  return useQuery({
    queryKey: ['assistant', 'status'],
    queryFn: () => api.get<AssistantStatusDTO>('/assistant/status'),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** True when Ollama is up and the configured model is installed (required for PDF imports). */
export function useLlmReady() {
  const { data: status, isLoading, isFetching } = useAssistantStatus();
  const ready = Boolean(status?.available && status?.modelReady);
  return {
    ready,
    /** Disable import while status is unknown or LLM is unavailable. */
    disabled: isLoading || !ready,
    checking: isLoading || (isFetching && !status),
    status,
  };
}

export function useConversations() {
  return useQuery({
    queryKey: ['assistant', 'conversations'],
    queryFn: () => api.get<ConversationSummaryDTO[]>('/assistant/conversations'),
  });
}

export function fetchConversation(id: number) {
  return api.get<ConversationDetailDTO>(`/assistant/conversations/${id}`);
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/assistant/conversations/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['assistant', 'conversations'] }),
  });
}

export interface StreamHandlers {
  onConversationId: (id: number) => void;
  onToken: (token: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}

/**
 * Streams a chat completion from the local assistant. Reads the SSE body chunk
 * by chunk and dispatches events as they arrive.
 */
export async function streamAssistantChat(
  input: { conversationId?: number; content: string },
  handlers: StreamHandlers,
) {
  const response = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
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
        const data = JSON.parse(payload) as {
          conversationId?: number;
          token?: string;
          error?: string;
          done?: boolean;
        };
        if (data.conversationId) handlers.onConversationId(data.conversationId);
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
