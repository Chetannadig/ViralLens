/**
 * RLS isolation integration test.
 *
 * Proves that user B cannot read user A's rows in any content table.
 * Requires a running Postgres with pgvector, the docchat_app role, and
 * migrations applied. Run with:
 *   pnpm test:integration --filter @docchat/db
 *
 * The test connects as docchat_app (no BYPASSRLS).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../schema.js";
import { withUserTx } from "../with-user-tx.js";

// Use the app role (non-BYPASSRLS) — the same role the real app uses.
const TEST_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://docchat_app:docchat_app_local@localhost:5432/docchat";

const ADMIN_URL =
  process.env.DATABASE_URL ??
  "postgresql://docchat_admin:docchat_local@localhost:5432/docchat";

const USER_A_ID = "00000000-0000-4000-a000-000000000001";
const USER_B_ID = "00000000-0000-4000-a000-000000000002";

let adminClient: ReturnType<typeof postgres>;
let adminDb: ReturnType<typeof drizzle>;
let appClient: ReturnType<typeof postgres>;
let appDb: ReturnType<typeof drizzle>;

beforeAll(async () => {
  // Admin connection for seeding (bypasses RLS via superuser)
  adminClient = postgres(ADMIN_URL);
  adminDb = drizzle(adminClient, { schema });

  // App connection — the one under test (RLS enforced)
  appClient = postgres(TEST_URL);
  appDb = drizzle(appClient, { schema });

  // Seed two users
  await adminDb
    .insert(schema.users)
    .values([
      { id: USER_A_ID, name: "Alice", email: "alice@test.local" },
      { id: USER_B_ID, name: "Bob", email: "bob@test.local" },
    ])
    .onConflictDoNothing();

  // Seed a document for user A
  await adminDb.insert(schema.documents).values({
    id: "00000000-0000-4000-b000-000000000001",
    ownerId: USER_A_ID,
    title: "Alice's Secret Doc",
  }).onConflictDoNothing();

  // Seed a document_version for user A
  await adminDb.insert(schema.documentVersions).values({
    id: "00000000-0000-4000-c000-000000000001",
    documentId: "00000000-0000-4000-b000-000000000001",
    ownerId: USER_A_ID,
    versionNo: 1,
    storageKey: "test/alice-doc-v1",
    mimeType: "application/pdf",
    status: "ready",
  }).onConflictDoNothing();

  // Seed a chunk for user A
  await adminDb.insert(schema.chunks).values({
    id: "00000000-0000-4000-d000-000000000001",
    versionId: "00000000-0000-4000-c000-000000000001",
    documentId: "00000000-0000-4000-b000-000000000001",
    ownerId: USER_A_ID,
    ordinal: 1,
    pageStart: 1,
    pageEnd: 1,
    kind: "text",
    content: "Alice's secret content",
    tokenCount: 10,
    searchable: true,
  }).onConflictDoNothing();

  // Seed a conversation for user A
  await adminDb.insert(schema.conversations).values({
    id: "00000000-0000-4000-e000-000000000001",
    ownerId: USER_A_ID,
    title: "Alice's chat",
  }).onConflictDoNothing();

  // Seed a message for user A
  await adminDb.insert(schema.messages).values({
    id: "00000000-0000-4000-f000-000000000001",
    conversationId: "00000000-0000-4000-e000-000000000001",
    ownerId: USER_A_ID,
    role: "assistant",
    content: "Answer for Alice",
    answerState: "answered",
  }).onConflictDoNothing();
});

afterAll(async () => {
  // Clean up seed data (admin bypasses RLS)
  await adminDb.execute(sql`DELETE FROM messages WHERE owner_id = ${USER_A_ID}`);
  await adminDb.execute(sql`DELETE FROM conversations WHERE owner_id = ${USER_A_ID}`);
  await adminDb.execute(sql`DELETE FROM chunks WHERE owner_id = ${USER_A_ID}`);
  await adminDb.execute(sql`DELETE FROM document_versions WHERE owner_id = ${USER_A_ID}`);
  await adminDb.execute(sql`DELETE FROM documents WHERE owner_id = ${USER_A_ID}`);
  await adminDb.execute(sql`DELETE FROM users WHERE id IN (${USER_A_ID}, ${USER_B_ID})`);

  await adminClient.end();
  await appClient.end();
});

describe("RLS isolation", () => {
  it("user A can read their own documents", async () => {
    const rows = await withUserTx(appDb, USER_A_ID, async (tx) => {
      return tx.select().from(schema.documents);
    });
    expect(rows.length).toBe(1);
    expect(rows[0]!.title).toBe("Alice's Secret Doc");
  });

  it("user B cannot read user A's documents", async () => {
    const rows = await withUserTx(appDb, USER_B_ID, async (tx) => {
      return tx.select().from(schema.documents);
    });
    expect(rows.length).toBe(0);
  });

  it("user B cannot read user A's document_versions", async () => {
    const rows = await withUserTx(appDb, USER_B_ID, async (tx) => {
      return tx.select().from(schema.documentVersions);
    });
    expect(rows.length).toBe(0);
  });

  it("user B cannot read user A's chunks", async () => {
    const rows = await withUserTx(appDb, USER_B_ID, async (tx) => {
      return tx.select().from(schema.chunks);
    });
    expect(rows.length).toBe(0);
  });

  it("user B cannot read user A's conversations", async () => {
    const rows = await withUserTx(appDb, USER_B_ID, async (tx) => {
      return tx.select().from(schema.conversations);
    });
    expect(rows.length).toBe(0);
  });

  it("user B cannot read user A's messages", async () => {
    const rows = await withUserTx(appDb, USER_B_ID, async (tx) => {
      return tx.select().from(schema.messages);
    });
    expect(rows.length).toBe(0);
  });

  it("user A can read their own chunks", async () => {
    const rows = await withUserTx(appDb, USER_A_ID, async (tx) => {
      return tx.select().from(schema.chunks);
    });
    expect(rows.length).toBe(1);
    expect(rows[0]!.content).toBe("Alice's secret content");
  });
});
