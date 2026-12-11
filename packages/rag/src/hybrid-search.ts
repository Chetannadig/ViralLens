/**
 * Hybrid search with Reciprocal Rank Fusion (RRF).
 *
 * Takes top 40 by cosine similarity and top 40 by fulltext rank,
 * filtered by owner_id, searchable=true, and document scope.
 * Fuses with RRF (k=60) and returns the top results.
 *
 * Uses the tx (transaction) parameter directly -- never imports
 * a database client. The caller is responsible for wrapping in
 * withUserTx to set app.user_id for RLS.
 */

import { sql } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SearchResult {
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

export interface HybridSearchParams {
  query: string;
  queryEmbedding: number[];
  scope: string[] | null;
  userId: string;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RRF_K = 60;
const RETRIEVAL_WINDOW = 40;
const DEFAULT_LIMIT = 20;

// ---------------------------------------------------------------------------
// Tx type -- matches drizzle PostgresJsDatabase enough to call execute()
// ---------------------------------------------------------------------------

interface TxLike {
  execute<T>(query: ReturnType<typeof sql>): Promise<T[]>;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Hybrid search: vector + fulltext with RRF fusion.
 *
 * @param params - query text, query embedding, scope (document IDs or null for all), userId, optional limit
 * @param tx     - a drizzle transaction with app.user_id already set via withUserTx
 */
export async function hybridSearch(
  params: HybridSearchParams,
  tx: TxLike,
): Promise<SearchResult[]> {
  const { query, queryEmbedding, scope, limit = DEFAULT_LIMIT } = params;
  const embeddingLiteral = `'[${queryEmbedding.join(",")}]'::vector`;

  const scopeFilter =
    scope && scope.length > 0
      ? sql`AND document_id = ANY(${scope})`
      : sql``;

  // --- Vector search: top RETRIEVAL_WINDOW by cosine similarity ---
  const vectorRows = await tx.execute<{ id: string; rank_pos: number }>(sql`
    SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> ${sql.raw(embeddingLiteral)}) AS rank_pos
    FROM chunks
    WHERE owner_id = current_setting('app.user_id')::uuid
      AND searchable = true
      ${scopeFilter}
    ORDER BY embedding <=> ${sql.raw(embeddingLiteral)}
    LIMIT ${RETRIEVAL_WINDOW}
  `);

  // --- Fulltext search: top RETRIEVAL_WINDOW by ts_rank ---
  const ftsRows = await tx.execute<{ id: string; rank_pos: number }>(sql`
    SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank(tsv, websearch_to_tsquery('english', ${query})) DESC) AS rank_pos
    FROM chunks
    WHERE owner_id = current_setting('app.user_id')::uuid
      AND searchable = true
      AND tsv @@ websearch_to_tsquery('english', ${query})
      ${scopeFilter}
    ORDER BY ts_rank(tsv, websearch_to_tsquery('english', ${query})) DESC
    LIMIT ${RETRIEVAL_WINDOW}
  `);

  // --- Build rank maps ---
  const vectorRanks = new Map<string, number>();
  for (const row of vectorRows) {
    vectorRanks.set(String(row.id), Number(row.rank_pos));
  }

  const ftsRanks = new Map<string, number>();
  for (const row of ftsRows) {
    ftsRanks.set(String(row.id), Number(row.rank_pos));
  }

  // --- Reciprocal Rank Fusion ---
  const allIds = new Set([...vectorRanks.keys(), ...ftsRanks.keys()]);
  const fused: Array<{ id: string; score: number }> = [];

  for (const id of allIds) {
    let score = 0;
    const vRank = vectorRanks.get(id);
    if (vRank !== undefined) {
      score += 1 / (RRF_K + vRank);
    }
    const fRank = ftsRanks.get(id);
    if (fRank !== undefined) {
      score += 1 / (RRF_K + fRank);
    }
    fused.push({ id, score });
  }

  fused.sort((a, b) => b.score - a.score);
  const topFused = fused.slice(0, limit);
  const topIds = topFused.map((r) => r.id);
  const scoreMap = new Map(topFused.map((r) => [r.id, r.score]));

  if (topIds.length === 0) return [];

  // --- Fetch full chunk data for top IDs ---
  const fullRows = await tx.execute<{
    id: string;
    version_id: string;
    document_id: string;
    ordinal: number;
    page_start: number;
    page_end: number;
    section_path: string | null;
    kind: "text" | "table";
    content: string;
    context: string | null;
  }>(sql`
    SELECT id, version_id, document_id, ordinal, page_start, page_end,
           section_path, kind, content, context
    FROM chunks
    WHERE id = ANY(${topIds})
      AND owner_id = current_setting('app.user_id')::uuid
      AND searchable = true
  `);

  const rowMap = new Map(fullRows.map((r) => [String(r.id), r]));

  // --- Return in fused rank order ---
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
}
