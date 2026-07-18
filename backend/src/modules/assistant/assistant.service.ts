import type { AssistantStatusDTO, ChatMessageDTO } from '@finance/shared';
import { config } from '../../config';
import { buildPortfolioContext } from './assistant.context';

function buildSystemPrompt(): string {
  return [
    "Tu es un assistant d'analyse patrimoniale intégré à une application de gestion de patrimoine familial, hébergée localement.",
    "Tu as accès à un instantané des données financières du foyer (ci-dessous). Réponds toujours en français, de façon claire, structurée et chiffrée.",
    'Tu peux réaliser des analyses et des simulations : projection d\'épargne, capacité d\'emprunt, remboursement anticipé de crédit, allocation d\'actifs, préparation de la retraite, achat immobilier, donation et succession.',
    'Quand tu fais une simulation, explicite tes hypothèses (taux, durée, inflation…) et pose les formules avant de donner un résultat. Ne fabrique jamais de chiffres qui ne découlent pas des données ou d\'hypothèses annoncées.',
    "Tu n'es pas un conseiller financier ou fiscal agréé. Présente tes analyses à titre informatif et éducatif ; si on te demande une recommandation d'investissement personnalisée, rappelle-le et invite à consulter un professionnel.",
    '',
    '# Données du foyer',
    buildPortfolioContext(),
  ].join('\n');
}

interface OllamaTagsResponse {
  models?: { name: string; model?: string }[];
}

export async function getAssistantStatus(): Promise<AssistantStatusDTO> {
  try {
    const response = await fetch(`${config.ollamaBaseUrl}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      return { available: false, model: config.ollamaModel, modelReady: false, installedModels: [] };
    }
    const data = (await response.json()) as OllamaTagsResponse;
    const installedModels = (data.models ?? []).map((m) => m.name);
    // Ollama tags carry the tag suffix (e.g. "llama3.1:latest"); match on the base name too.
    const modelReady = installedModels.some(
      (name) => name === config.ollamaModel || name.split(':')[0] === config.ollamaModel,
    );
    return { available: true, model: config.ollamaModel, modelReady, installedModels };
  } catch {
    return { available: false, model: config.ollamaModel, modelReady: false, installedModels: [] };
  }
}

interface OllamaChatChunk {
  message?: { role: string; content: string };
  done?: boolean;
}

/**
 * Streams the assistant reply from the local Ollama runtime token by token.
 * The portfolio snapshot is injected as a system message; the caller's messages
 * follow. Nothing is sent to any remote service.
 */
export async function* streamChat(
  messages: ChatMessageDTO[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  // Probe first: a fetch to a closed port can hang (Happy-Eyeballs on localhost)
  // instead of refusing, so fail fast with a clear message when Ollama is down.
  const status = await getAssistantStatus();
  if (!status.available) {
    throw new Error("Ollama n'est pas démarré (http://localhost:11434 injoignable)");
  }
  if (!status.modelReady) {
    throw new Error(`le modèle « ${config.ollamaModel} » n'est pas installé (ollama pull ${config.ollamaModel})`);
  }

  const ollamaMessages = [
    { role: 'system', content: buildSystemPrompt() },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.ollamaModel, messages: ollamaMessages, stream: true }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`Ollama a répondu ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let chunk: OllamaChatChunk;
      try {
        chunk = JSON.parse(trimmed);
      } catch {
        continue;
      }
      if (chunk.message?.content) {
        yield chunk.message.content;
      }
      if (chunk.done) return;
    }
  }
}
