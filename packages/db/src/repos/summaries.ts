import { eq, and } from "drizzle-orm";
import { db } from "../client.js";
import { documentSummaries } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

export async function getSummary(userId: string, versionId: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(documentSummaries)
      .where(
        and(
          eq(documentSummaries.versionId, versionId),
          eq(documentSummaries.ownerId, userId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function upsertSummary(
  userId: string,
  versionId: string,
  input: {
    summary: string;
    topics: string[];
    suggestedQuestions: string[];
  },
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(documentSummaries)
      .values({
        versionId,
        ownerId: userId,
        summary: input.summary,
        topics: input.topics,
        suggestedQuestions: input.suggestedQuestions,
      })
      .onConflictDoUpdate({
        target: documentSummaries.versionId,
        set: {
          summary: input.summary,
          topics: input.topics,
          suggestedQuestions: input.suggestedQuestions,
        },
      })
      .returning();
    return rows[0]!;
  });
}
