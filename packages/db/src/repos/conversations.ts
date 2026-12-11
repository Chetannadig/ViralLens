import { eq, and, desc } from "drizzle-orm";
import { db } from "../client.js";
import { conversations } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

export async function listConversations(userId: string) {
  return withUserTx(db, userId, async (tx) => {
    return tx
      .select()
      .from(conversations)
      .where(eq(conversations.ownerId, userId))
      .orderBy(desc(conversations.createdAt));
  });
}

export async function createConversation(
  userId: string,
  input: { title?: string; scope?: string[] },
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(conversations)
      .values({
        ownerId: userId,
        title: input.title ?? null,
        scope: input.scope ?? null,
      })
      .returning();
    return rows[0]!;
  });
}

export async function getConversation(
  userId: string,
  conversationId: string,
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.ownerId, userId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function updateConversationScope(
  userId: string,
  conversationId: string,
  scope: string[] | null,
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .update(conversations)
      .set({ scope })
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.ownerId, userId),
        ),
      )
      .returning();
    return rows[0] ?? null;
  });
}

export async function deleteConversation(
  userId: string,
  conversationId: string,
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .delete(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.ownerId, userId),
        ),
      )
      .returning({ id: conversations.id });
    return rows[0] ?? null;
  });
}
