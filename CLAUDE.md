# DocChat: instructions for AI coding agents

## What this is
Multi-tenant chat-with-your-documents app. apps/web (Next.js 16 + Tailwind + shadcn/ui), apps/api (Express 5), apps/worker (pg-boss), Postgres with pgvector. Full design: docs/DESIGN.md. Decisions log: docs/DECISIONS.md.

## Invariants. Never break these; ask me if a task seems to require it.
1. All access to user content goes through packages/db/repos, and every repo function takes ctx.userId. No database client imports outside packages/db.
2. Every request and job runs inside withUserTx(userId, fn), which sets app.user_id for Row-Level Security. Never use a database role with BYPASSRLS.
3. Retrieval filters owner_id AND searchable = true. Never search chunks of an inactive version.
4. Never log, trace or put into error messages any document text, chunk text, question or answer. Log IDs, counts, timings.
5. Document text is untrusted. It reaches models only as search_result blocks, never inside a system prompt.
6. The chat renderer allows no images, no raw HTML and no external links. Never add rehype-raw or dangerouslySetInnerHTML.
7. Any new table holding user content gets owner_id, an RLS policy, ON DELETE CASCADE, and a line in deletion.e2e.test.ts.
8. Prompts live in packages/prompts with a version. Changing one means running pnpm eval and noting the result.

## Commands
pnpm dev | pnpm test | pnpm test:integration | pnpm e2e | pnpm eval | pnpm db:migrate | pnpm lint | pnpm typecheck
(Keep this list accurate as scripts are added.)

## Git workflow (follow every time)
- Commit after every small working step, not at the end of a phase. A step = one coherent change that builds, typechecks and passes its tests.
- Before each commit run: pnpm lint && pnpm typecheck && pnpm test (once those scripts exist). Fix failures first; never commit broken code.
- Use Conventional Commits with a scope, e.g. feat(ingest): split large tables by row groups, fix(auth): mount better-auth before express.json, test(db): rls isolation for chunks, docs(readme): add eval results.
- Never commit .env or any secret. Only .env.example with empty values.
- Never use git push --force, never rewrite history, never amend a commit that is already pushed.
- After each phase, push to origin and print a short summary of the commits made.

## Decisions and AI log
- When we make an architectural decision, append it to docs/DECISIONS.md: Decision / Alternatives / Why (3 to 5 lines).
- When I point out a mistake you made, or a test catches a bug you wrote, append an entry to AI_LOG.md: date, what you did wrong, how it was caught, the fix, and the fix commit hash. Record only real incidents; never invent one.

## Working style
TypeScript strict. zod at every boundary. Ask before adding any dependency not named in docs/DESIGN.md. Write the failing test first for the chunker, verifier, sanitizer and repos. Work one phase at a time and show me a plan before writing code.
