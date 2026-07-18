import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as assistantService from './assistant.service';
import * as conversationsService from './conversations.service';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

assistantRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json(await assistantService.getAssistantStatus());
  }),
);

// --- Conversation history ---------------------------------------------------

assistantRouter.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    res.json(conversationsService.listConversations(req.user!.userId));
  }),
);

assistantRouter.get(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    res.json(conversationsService.getConversation(req.user!.userId, Number(req.params.id)));
  }),
);

assistantRouter.delete(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    conversationsService.deleteConversation(req.user!.userId, Number(req.params.id));
    res.status(204).send();
  }),
);

// --- Streaming chat ---------------------------------------------------------

const chatSchema = z.object({
  conversationId: z.number().int().positive().optional(),
  content: z.string().min(1),
});

assistantRouter.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const { conversationId, content } = chatSchema.parse(req.body);
    const userId = req.user!.userId;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    const send = (payload: unknown) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

    // Refuse early (without creating a conversation) if the model isn't ready.
    const status = await assistantService.getAssistantStatus();
    if (!status.available || !status.modelReady) {
      send({
        error: !status.available
          ? "Ollama n'est pas démarré. Vérifiez qu'il tourne sur http://localhost:11434."
          : `Le modèle « ${status.model} » n'est pas installé (ollama pull ${status.model}).`,
      });
      res.end();
      return;
    }

    // Resolve (or create) the conversation and persist the user message.
    let convId = conversationId;
    if (convId != null) {
      conversationsService.assertOwned(userId, convId);
    } else {
      convId = conversationsService.createConversation(userId, content).id;
    }
    conversationsService.addMessage(convId, 'user', content);
    send({ conversationId: convId });

    const history = conversationsService.getMessages(convId);

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    let assistant = '';
    try {
      for await (const token of assistantService.streamChat(history, controller.signal)) {
        assistant += token;
        send({ token });
      }
      conversationsService.addMessage(convId, 'assistant', assistant);
      send({ done: true });
    } catch (err) {
      // Persist whatever streamed so the conversation stays consistent.
      if (assistant) conversationsService.addMessage(convId, 'assistant', assistant);
      if (!controller.signal.aborted) {
        send({ error: err instanceof Error ? err.message : 'Assistant local indisponible.' });
      }
    } finally {
      res.end();
    }
  }),
);
