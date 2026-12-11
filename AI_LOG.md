# AI mistake log

Each entry records a real incident: what the AI did wrong, how it was caught, the fix, and the commit hash. No invented entries.

---

## 2026-12-11 — Raw SQL ANY() with JS arrays (twice)

**What went wrong:** Used `sql\`WHERE id = ANY(\${array})\`` in two places in `chunks.ts` — the tsvector UPDATE and the final chunk fetch in `searchChunks`. Drizzle serializes JS arrays as individual bind params `($1, $2, ...)` but Postgres `ANY()` expects an array literal starting with `{`. Both queries failed with `malformed array literal`.

**How it was caught:** The tsvector bug was caught during ingestion testing (chunks inserted but tsv stayed null). The searchChunks bug was caught during E2E chat testing — search silently failed and answers were always "not found".

**Fix:** Replaced raw `ANY()` calls with drizzle's `inArray()` operator, which correctly handles array serialization.

**Commits:** `da98433` (tsvector fix), `262ad39` (searchChunks fetch fix)
