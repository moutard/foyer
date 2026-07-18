import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required('JWT_SECRET', 'dev-only-insecure-secret'),
  cookieName: 'auth_token',
  cookieMaxAgeMs: 30 * 24 * 60 * 60 * 1000, // 30 days, sliding
  // Local LLM (Ollama) — the assistant runs entirely on-device, no data leaves the machine.
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL ?? 'llama3.1',
};
