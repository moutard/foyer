import { and, asc, desc, eq } from 'drizzle-orm';
import type { ChatRole, ConversationDetailDTO, ConversationSummaryDTO } from '@finance/shared';
import { db } from '../../db/client';
import { chatMessages, conversations } from '../../db/schema';
import { AppError } from '../../utils/AppError';

type ConversationRow = typeof conversations.$inferSelect;

function toSummary(row: ConversationRow): ConversationSummaryDTO {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** A short title derived from the first user message. */
function deriveTitle(content: string): string {
  const clean = content.trim().replace(/\s+/g, ' ');
  return clean.length > 60 ? `${clean.slice(0, 60)}…` : clean;
}

export function listConversations(userId: number): ConversationSummaryDTO[] {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt))
    .all()
    .map(toSummary);
}

function getOwnedConversation(userId: number, id: number): ConversationRow {
  const row = db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .get();
  if (!row) {
    throw AppError.notFound('Conversation not found');
  }
  return row;
}

export function getConversation(userId: number, id: number): ConversationDetailDTO {
  const row = getOwnedConversation(userId, id);
  const messages = db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, id))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    .all()
    .map((m) => ({ role: m.role, content: m.content }));
  return { id: row.id, title: row.title, messages };
}

export function createConversation(userId: number, firstMessage: string): ConversationRow {
  return db
    .insert(conversations)
    .values({ userId, title: deriveTitle(firstMessage) })
    .returning()
    .get();
}

export function addMessage(conversationId: number, role: ChatRole, content: string): void {
  db.insert(chatMessages).values({ conversationId, role, content }).run();
  db.update(conversations)
    .set({ updatedAt: new Date() })
    .where(eq(conversations.id, conversationId))
    .run();
}

export function getMessages(conversationId: number): { role: ChatRole; content: string }[] {
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    .all()
    .map((m) => ({ role: m.role, content: m.content }));
}

export function deleteConversation(userId: number, id: number): void {
  getOwnedConversation(userId, id);
  db.delete(conversations).where(eq(conversations.id, id)).run();
}

export function assertOwned(userId: number, id: number): void {
  getOwnedConversation(userId, id);
}
