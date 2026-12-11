import { sql, inArray } from "drizzle-orm";
import { db } from "../client.js";
import { chunks } from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

interface InsertChunk {
  versionId: string;
  documentId: string;
  ordinal: number;
  pageStart: number;
  pageEnd: number;
  sectionPath?: string;
  kind: "text" | "table";
  content: string;
  context?: string;
  tokenCount: number;
  embedding?: number[];
  tsv?: string;
}

interface SearchParams {
  embedding?: number[];
  queryText: string;
  scope?: string[];
  limit: number;
}

interface SearchResult {
  id: string;
  versionId: string;
  documentId: string;
  ordinal: number;
  pageStart: number;
  pageEnd: number;
  sectionPath: string | null;
  kind: "text" | "table";
  content: string;
  context: string | null;
  score: number;
}

export async function insertChunks(userId: string, rows: InsertChunk[]) {
  if (rows.length === 0) return [];
  return withUserTx(db, userId, async (tx) => {
    const values = rows.map((r) => ({
      versionId: r.versionId,
      documentId: r.documentId,
      ownerId: userId,
      ordinal: r.ordinal,
      pageStart: r.pageStart,
      pageEnd: r.pageEnd,
      sectionPath: r.sectionPath ?? null,
      kind: r.kind,
      content: r.content,
      context: r.context ?? null,
      tokenCount: r.tokenCount,
      // Only pass embedding when present; omit tsv (populated via UPDATE below)
      ...(r.embedding && r.embedding.length > 0 ? { embedding: r.embedding } : {}),
    }));
    const inserted = await tx.insert(chunks).values(values).returning({ id: chunks.id });

    // Populate tsvector for full-text search using Postgres's native function.
    // We do this as an UPDATE after INSERT because drizzle cannot inline
    // to_tsvector() as a column default in the values clause.
    if (inserted.length > 0) {
      const ids = inserted.map((r) => r.id);
      await tx
        .update(chunks)
        .set({
          tsv: sql`to_tsvector('english', coalesce(context, '') || ' ' || content)`,
        })
        .where(inArray(chunks.id, ids));
    }

    return inserted;
  });
}

export async function searchChunks(userId: string, params: SearchParams) {
  const { embedding, queryText, scope, limit } = params;
  const k = 60; // RRF constant

  return withUserTx(db, userId, async (tx) => {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validScope = scope?.filter((id) => uuidRe.test(id));
    const scopeFilter = validScope && validScope.length > 0
      ? sql`AND document_id = ANY(${sql.raw(`ARRAY[${validScope.map((id) => `'${id}'::uuid`).join(",")}]`)})`
      : sql``;

    // Vector search (skip when no embedding provided)
    let vectorResults: Array<{ id: string; score: number }> = [];
    if (embedding && embedding.length > 0) {
      const embeddingLiteral = `'[${embedding.join(",")}]'::vector`;
      vectorResults = await tx.execute<{ id: string; score: number }>(sql`
        SELECT id, 1 - (embedding <=> ${sql.raw(embeddingLiteral)}) as score
        FROM chunks
        WHERE owner_id = current_setting('app.user_id')::uuid
          AND searchable = true
          ${scopeFilter}
        ORDER BY embedding <=> ${sql.raw(embeddingLiteral)}
        LIMIT ${limit}
      `);
    }

    // Fulltext search
    const ftsResults = await tx.execute<{ id: string; score: number }>(sql`
      SELECT id, ts_rank(tsv, websearch_to_tsquery('english', ${queryText})) as score
      FROM chunks
      WHERE owner_id = current_setting('app.user_id')::uuid
        AND searchable = true
        AND tsv @@ websearch_to_tsquery('english', ${queryText})
        ${scopeFilter}
      ORDER BY score DESC
      LIMIT ${limit}
    `);

    // Build rank maps (1-indexed ranks)
    const vectorRanks = new Map<string, number>();
    for (let i = 0; i < vectorResults.length; i++) {
      const row = vectorResults[i]!;
      vectorRanks.set(String(row.id), i + 1);
    }

    const ftsRanks = new Map<string, number>();
    for (let i = 0; i < ftsResults.length; i++) {
      const row = ftsResults[i]!;
      ftsRanks.set(String(row.id), i + 1);
    }

    // Reciprocal Rank Fusion
    const allIds = new Set([...vectorRanks.keys(), ...ftsRanks.keys()]);
    const fused: Array<{ id: string; score: number }> = [];
    for (const id of allIds) {
      let score = 0;
      const vRank = vectorRanks.get(id);
      if (vRank !== undefined) score += 1 / (k + vRank);
      const fRank = ftsRanks.get(id);
      if (fRank !== undefined) score += 1 / (k + fRank);
      fused.push({ id, score });
    }
    fused.sort((a, b) => b.score - a.score);
    const topIds = fused.slice(0, limit).map((r) => r.id);
    const scoreMap = new Map(fused.map((r) => [r.id, r.score]));

    if (topIds.length === 0) return [];

    // Fetch full chunk rows for the top IDs
    const fullRows = await tx
      .select({
        id: chunks.id,
        version_id: chunks.versionId,
        document_id: chunks.documentId,
        ordinal: chunks.ordinal,
        page_start: chunks.pageStart,
        page_end: chunks.pageEnd,
        section_path: chunks.sectionPath,
        kind: chunks.kind,
        content: chunks.content,
        context: chunks.context,
      })
      .from(chunks)
      .where(inArray(chunks.id, topIds));

    const rowMap = new Map(
      fullRows.map((r) => [String(r.id), r]),
    );

    // Return in fused rank order
    const results: SearchResult[] = [];
    for (const id of topIds) {
      const row = rowMap.get(id);
      if (!row) continue;
      results.push({
        id: row.id,
        versionId: row.version_id,
        documentId: row.document_id,
        ordinal: row.ordinal,
        pageStart: row.page_start,
        pageEnd: row.page_end,
        sectionPath: row.section_path,
        kind: row.kind,
        content: row.content,
        context: row.context,
        score: scoreMap.get(id) ?? 0,
      });
    }
    return results;
  });
}
