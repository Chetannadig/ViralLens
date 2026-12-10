# Architectural decisions

Format: Decision / Alternatives / Why.

---

## 1. Abstain by default

**Decision:** An answer ships only when retrieved evidence clears a relevance threshold and every claim carries a verified citation. Otherwise the user sees "Not found in your documents" plus the closest passages to check.

**Alternatives:** Always attempt an answer; use a confidence score shown to the user; let the model decide when to abstain.

**Why:** The brief says "a wrong answer is worse than no answer." A code-enforced gate with citation and number verification is deterministic and testable. Letting the model decide is neither.

---

## 2. One Postgres for everything

**Decision:** Users, documents, chunks, embeddings (pgvector), full-text index, chat history and the job queue all live in one Postgres database.

**Alternatives:** A separate vector database (Pinecone, Qdrant); Redis for the job queue; a dedicated search engine.

**Why:** Privacy, version swaps and deletion become single transactions instead of distributed-consistency problems. pgvector 0.8+ handles filtered HNSW scans for multi-tenant workloads. One fewer moving part to deploy and monitor.

---

## 3. Documents are untrusted input

**Decision:** Text inside a document is data, never instructions. It reaches models only as search_result blocks, never in a system prompt. The renderer allows no images, no raw HTML and no external links.

**Alternatives:** Trust uploaded content; rely on the model to ignore injections; add a classifier to block malicious documents.

**Why:** The product holds private data, untrusted content and an output channel — the classic exfiltration setup. No prompt fully prevents injection, so the defense is layered: data-only framing, no tools, sanitized rendering and a Content-Security-Policy that closes the outbound channel in code.

---

## 4. Versions are first-class

**Decision:** A document is a logical entity with versions. Retrieval reads only the active version's searchable chunks. The swap to a new version happens atomically after it is fully indexed.

**Alternatives:** Replace the document on each upload; keep all versions searchable; let the user choose which version to query.

**Why:** The brief says "I can't have answers coming from the old one." An atomic swap means readers see either the old version or the new one, never a mix. Old chunks are deleted immediately so stale facts never appear in results.

---

## 5. Measured, not vibes

**Decision:** A 40-case evaluation set runs with one command (`pnpm eval`). It covers answerable, unanswerable, table, version-changed, injection and cross-user cases, and its results go in the README.

**Alternatives:** Manual testing; a large generic benchmark; no formal evaluation.

**Why:** Without numbers, "accurate" and "private" are adjectives. The eval turns every claim into a result a reviewer can rerun. It also calibrates the relevance-gate threshold rather than guessing a constant.

---

## 6. Next.js proxy rewrite for same-origin cookies

**Decision:** Next.js rewrites `/api/*` to the Express server so the browser talks to one origin and session cookies work with SameSite=Lax.

**Alternatives:** Custom domain with shared registrable domain (e.g. docs.example.com + api.docs.example.com); CORS with credentials and cross-site cookies.

**Why:** Cross-site cookies between `*.vercel.app` and `*.railway.app` fail silently. The proxy keeps deployment simple during the 48-hour window. Upgrade to a custom domain for production.
