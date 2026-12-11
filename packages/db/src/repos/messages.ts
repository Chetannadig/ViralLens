import { eq, and, asc, inArray } from "drizzle-orm";
import { db } from "../client.js";
import { messages, citations } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

export async function listMessages(userId: string, conversationId: string) {
  return withUserTx(db, userId, async (tx) => {
    const msgs = await tx
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.ownerId, userId),
        ),
      )
      .orderBy(asc(messages.createdAt));

    const messageIds = msgs.map((m) => m.id);
    if (messageIds.length === 0) return [];

    const allCitations = await tx
      .select()
      .from(citations)
      .where(
        and(
          inArray(citations.messageId, messageIds),
          eq(citations.ownerId, userId),
        ),
      );

    const citationsByMessage = new Map<string, typeof allCitations>();
    for (const c of allCitations) {
      const existing = citationsByMessage.get(c.messageId) ?? [];
      existing.push(c);
      citationsByMessage.set(c.messageId, existing);
    }

    return msgs.map((m) => ({
      ...m,
      citations: citationsByMessage.get(m.id) ?? [],
    }));
  });
}

export async function createUserMessage(
  userId: string,
  conversationId: string,
  content: string,
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(messages)
      .values({
        conversationId,
        ownerId: userId,
        role: "user",
        content,
      })
      .returning();
    return rows[0]!;
  });
}

export async function createAssistantMessage(
  userId: string,
  conversationId: string,
  input: {
    content: string;
    answerState: "answered" | "partial" | "not_found";
    promptVersion?: string;
    model?: string;
    tokensIn?: number;
    tokensOut?: number;
    latencyMs?: number;
  },
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(messages)
      .values({
        conversationId,
        ownerId: userId,
        role: "assistant",
        content: input.content,
        answerState: input.answerState,
        promptVersion: input.promptVersion ?? null,
        model: input.model ?? null,
        tokensIn: input.tokensIn ?? null,
        tokensOut: input.tokensOut ?? null,
        latencyMs: input.latencyMs ?? null,
      })
      .returning();
    return rows[0]!;
  });
}

export async function createCitations(
  userId: string,
  messageId: string,
  rows: Array<{
    documentId: string;
    versionId: string;
    chunkId: string;
    page: number;
    quote: string;
  }>,
) {
  if (rows.length === 0) return [];
  return withUserTx(db, userId, async (tx) => {
    const values = rows.map((r) => ({
      messageId,
      ownerId: userId,
      documentId: r.documentId,
      versionId: r.versionId,
      chunkId: r.chunkId,
      page: r.page,
      quote: r.quote,
    }));
    return tx.insert(citations).values(values).returning();
  });
}
