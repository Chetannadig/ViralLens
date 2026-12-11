import { eq, and, desc } from "drizzle-orm";
import { db } from "../client.js";
import { documents, documentVersions } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

export async function listDocuments(userId: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .select({
        id: documents.id,
        title: documents.title,
        activeVersionId: documents.activeVersionId,
        createdAt: documents.createdAt,
        versionNo: documentVersions.versionNo,
        status: documentVersions.status,
        mimeType: documentVersions.mimeType,
        pageCount: documentVersions.pageCount,
      })
      .from(documents)
      .leftJoin(
        documentVersions,
        eq(documents.activeVersionId, documentVersions.id),
      )
      .where(eq(documents.ownerId, userId))
      .orderBy(desc(documents.createdAt));
    return rows;
  });
}

export async function getDocument(userId: string, documentId: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .select({
        id: documents.id,
        title: documents.title,
        activeVersionId: documents.activeVersionId,
        createdAt: documents.createdAt,
        versionNo: documentVersions.versionNo,
        status: documentVersions.status,
        mimeType: documentVersions.mimeType,
        pageCount: documentVersions.pageCount,
        storageKey: documentVersions.storageKey,
      })
      .from(documents)
      .leftJoin(
        documentVersions,
        eq(documents.activeVersionId, documentVersions.id),
      )
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, userId)))
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function createDocument(userId: string, title: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .insert(documents)
      .values({ ownerId: userId, title })
      .returning();
    return rows[0]!;
  });
}

export async function deleteDocument(userId: string, documentId: string) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .delete(documents)
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, userId)))
      .returning({ id: documents.id });
    return rows[0] ?? null;
  });
}

export async function renameDocument(
  userId: string,
  documentId: string,
  title: string,
) {
  return withUserTx(db, userId, async (tx) => {
    const rows = await tx
      .update(documents)
      .set({ title })
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, userId)))
      .returning();
    return rows[0] ?? null;
  });
}
