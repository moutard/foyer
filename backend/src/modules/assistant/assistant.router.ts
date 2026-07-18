import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as assistantService from './assistant.service';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

assistantRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json(await assistantService.getAssistantStatus());
  }),
);

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1),
      }),
    )
    .min(1),
});

assistantRouter.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const { messages } = chatSchema.parse(req.body);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const controller = new AbortController();
    // Abort only when the client actually disconnects (response close), not when
    // the POST body finishes being read (which can fire req 'close' early).
    res.on('close', () => controller.abort());

    const send = (payload: unknown) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

    try {
      for await (const token of assistantService.streamChat(messages, controller.signal)) {
        send({ token });
      }
      send({ done: true });
    } catch (err) {
      if (!controller.signal.aborted) {
        const message =
          err instanceof Error
            ? `Assistant local indisponible : ${err.message}. Vérifiez qu'Ollama est démarré et que le modèle est installé.`
            : 'Assistant local indisponible.';
        send({ error: message });
      }
    } finally {
      res.end();
    }
  }),
);
