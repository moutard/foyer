import { config } from '../../config';
import { AppError } from '../../utils/AppError';
import { getAssistantStatus } from './assistant.service';

/** Ensure Ollama is up and the configured model is pulled. */
export async function requireOllamaReady(): Promise<void> {
  const status = await getAssistantStatus();
  if (!status.available) {
    throw AppError.badRequest("Ollama n'est pas démarré (http://localhost:11434 injoignable).");
  }
  if (!status.modelReady) {
    throw AppError.badRequest(
      `Le modèle « ${status.model} » n'est pas installé (ollama pull ${status.model}).`,
    );
  }
}

/** Non-streaming JSON-mode chat completion. */
export async function callOllamaJson(prompt: string): Promise<string> {
  const response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ollamaModel,
      format: 'json',
      stream: false,
      options: { temperature: 0 },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) {
    throw AppError.badRequest(`Ollama a répondu ${response.status}`);
  }
  const data = (await response.json()) as { message?: { content?: string } };
  return data.message?.content ?? '';
}
