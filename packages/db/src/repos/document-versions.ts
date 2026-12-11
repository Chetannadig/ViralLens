import { eq, and, sql } from "drizzle-orm";
import { db } from "../client.js";
import { documents, documentVersions, chunks } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

export async function createVersion(
  userId: string,
  documentId: string,
  input: { storageKey: string; mimeType: string; versionNo: number },
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(documentVersions)
      .values({
        documentId,
        ownerId: userId,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        versionNo: input.versionNo,
      })
      .returning();
    return rows[0]!;
  });
}

export async function getVersion(userId: string, versionId: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(documentVersions)
      .where(
        and(
          eq(documentVersions.id, versionId),
          eq(documentVersions.ownerId, userId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function updateVersionStatus(
  userId: string,
  versionId: string,
  input: {
    status: "uploaded" | "parsing" | "indexing" | "ready" | "failed" | "superseded";
    progress?: string;
    error?: string;
    pageCount?: number;
    sha256?: string;
  },
) {
  return withUserTx(db, userId, async (tx) => {
    const set: Record<string, unknown> = { status: input.status };
    if (input.progress !== undefined) set.progress = input.progress;
    if (input.error !== undefined) set.error = input.error;
    if (input.pageCount !== undefined) set.pageCount = input.pageCount;
    if (input.sha256 !== undefined) set.sha256 = input.sha256;

    const rows = await tx
      .update(documentVersions)
      .set(set)
      .where(
        and(
          eq(documentVersions.id, versionId),
          eq(documentVersions.ownerId, userId),
        ),
      )
      .returning();
    return rows[0] ?? null;
  });
}

export async function activateVersion(
  userId: string,
  versionId: string,
  documentId: string,
) {
  return withUserTx(db, userId, async (tx) => {
    // Find the current active version
    const [doc] = await tx
      .select({ activeVersionId: documents.activeVersionId })
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, userId)))
      .limit(1);

    const oldVersionId = doc?.activeVersionId;

    // Mark new version's chunks as searchable
    await tx
      .update(chunks)
      .set({ searchable: true })
      .where(
        and(eq(chunks.versionId, versionId), eq(chunks.ownerId, userId)),
      );

    // Point document to the new active version
    await tx
      .update(documents)
      .set({ activeVersionId: versionId })
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, userId)));

    // Mark new version as ready with activation timestamp
    await tx
      .update(documentVersions)
      .set({ status: "ready", activatedAt: sql`now()` })
      .where(
        and(
          eq(documentVersions.id, versionId),
          eq(documentVersions.ownerId, userId),
        ),
      );

    // If there was an old version, mark it superseded and delete its chunks
    if (oldVersionId) {
      await tx
        .update(documentVersions)
        .set({ status: "superseded" })
        .where(
          and(
            eq(documentVersions.id, oldVersionId),
            eq(documentVersions.ownerId, userId),
          ),
        );

      await tx
        .delete(chunks)
        .where(
          and(
            eq(chunks.versionId, oldVersionId),
            eq(chunks.ownerId, userId),
          ),
        );
    }
  });
}
