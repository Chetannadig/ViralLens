import Link from "next/link";

/* ------------------------------------------------------------------ */
/*  Architecture data for the visual diagram                           */
/* ------------------------------------------------------------------ */
const archLayers = [
  {
    label: "Frontend",
    color: "from-blue-500 to-blue-600",
    items: ["Next.js 16", "Tailwind CSS", "shadcn/ui"],
  },
  {
    label: "API",
    color: "from-indigo-500 to-indigo-600",
    items: ["Express 5", "Zod", "Helmet", "SSE streaming"],
  },
  {
    label: "Worker",
    color: "from-purple-500 to-purple-600",
    items: ["pg-boss queue", "PDF parser", "Chunker", "Embedder"],
  },
  {
    label: "Database",
    color: "from-emerald-500 to-emerald-600",
    items: ["Postgres 16", "pgvector", "Full-text search", "RLS"],
  },
  {
    label: "AI Layer",
    color: "from-amber-500 to-amber-600",
    items: ["Gemini 3.5 Flash Lite", "Gemini Embedding 001", "Full-text reranking"],
  },
];

const decisions = [
  {
    num: "01",
    title: "Abstain by Default",
    desc: "An answer ships only when evidence clears a relevance threshold and every claim has a verified citation. Otherwise: 'Not found in your documents' plus the closest passages.",
    why: "The brief says a wrong answer is worse than no answer. A code-enforced gate is deterministic and testable.",
    icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  },
  {
    num: "02",
    title: "One Postgres for Everything",
    desc: "Users, documents, chunks, embeddings (pgvector), full-text index, chat history and the job queue — all in one database.",
    why: "Privacy, version swaps and deletion become single transactions, not distributed-consistency problems.",
    icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4",
  },
  {
    num: "03",
    title: "Documents Are Untrusted Input",
    desc: "Document text is data, never instructions. It reaches models only as search_result blocks, never inside a system prompt. No images, no raw HTML, no external links in rendered answers.",
    why: "Private data + untrusted content + an output channel = classic exfiltration setup. Defense is layered: data-only framing, no tools, sanitized rendering, CSP headers.",
    icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
  },
  {
    num: "04",
    title: "Versions Are First-Class",
    desc: "A document is a logical entity with versions. Retrieval reads only the active version. The swap happens atomically after full indexing.",
    why: "The brief says 'I can't have answers from the old one.' Atomic swap means readers see v1 or v2, never a mix. Old chunks deleted immediately.",
    icon: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  },
  {
    num: "05",
    title: "Measured, Not Vibes",
    desc: "A 40-case evaluation set runs with one command (pnpm eval). It covers answerable, unanswerable, table, version-changed, injection and cross-user cases.",
    why: "Without numbers, 'accurate' and 'private' are adjectives. The eval turns every claim into a result a reviewer can rerun.",
    icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
];

const pipeline = [
  { step: "1", label: "Upload", desc: "Browser uploads file to storage" },
  { step: "2", label: "Validate", desc: "Magic bytes, SHA-256, page cap" },
  { step: "3", label: "Parse", desc: "Vision-based PDF to Markdown" },
  { step: "4", label: "Chunk", desc: "Split by headings, 500-token target" },
  { step: "5", label: "Contextualize", desc: "LLM adds section context" },
  { step: "6", label: "Embed", desc: "Voyage 768-dim vectors" },
  { step: "7", label: "Summarize", desc: "Topics + suggested questions" },
  { step: "8", label: "Activate", desc: "Atomic version swap" },
];

const retrievalSteps = [
  { step: "1", label: "Rewrite", desc: "Follow-up becomes standalone query" },
  { step: "2", label: "Hybrid Search", desc: "Vector + full-text, fused via RRF" },
  { step: "3", label: "Rerank", desc: "Voyage rerank-2.5, top 8 kept" },
  { step: "4", label: "Relevance Gate", desc: "Skip LLM if score too low" },
  { step: "5", label: "Generate", desc: "Gemini answers from passages only" },
  { step: "6", label: "Verify", desc: "Every claim must have a citation" },
];

const privacyLayers = [
  {
    layer: "Route",
    desc: "requireUser middleware validates session. Client IDs are lookup keys, never proof of access.",
    color: "bg-blue-500",
  },
  {
    layer: "Repository",
    desc: "All DB access in packages/db/repos. Every function takes userId first. No imports outside this package.",
    color: "bg-indigo-500",
  },
  {
    layer: "Database (RLS)",
    desc: "Row-Level Security on every content table. SET LOCAL app.user_id before each transaction.",
    color: "bg-purple-500",
  },
];

const rejectedItems = [
  { name: "Semantic Answer Cache", why: "Serves cached answers to look-alike questions with different answers" },
  { name: "Agent Tools / Web Search", why: "Untrusted documents + tools = data exfiltration risk" },
  { name: "Separate Vector DB", why: "Two stores make deletion and version swaps non-atomic" },
  { name: "LangChain / LlamaIndex", why: "Hides prompts and retrieval logic behind abstractions" },
  { name: "Fine-tuning / GraphRAG", why: "Weeks of work with no evidence they're needed" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-purple-600 to-brand-800">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMSIgZmlsbD0icmdiYSgyNTUsMjU1LDI1NSwwLjA1KSIvPjwvc3ZnPg==')] opacity-60" />

        {/* Nav */}
        <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <svg className="h-4.5 w-4.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-white">DocChat</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#architecture" className="text-sm font-medium text-white/70 hover:text-white">Architecture</a>
            <a href="#decisions" className="text-sm font-medium text-white/70 hover:text-white">Decisions</a>
            <a href="#pipeline" className="text-sm font-medium text-white/70 hover:text-white">Pipeline</a>
            <a href="#privacy" className="text-sm font-medium text-white/70 hover:text-white">Privacy</a>
            <Link
              href="/dashboard"
              className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-700 shadow-sm hover:bg-brand-50"
            >
              Open App
            </Link>
          </div>
        </nav>

        {/* Hero content */}
        <div className="relative mx-auto max-w-6xl px-6 pb-24 pt-16">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white/80 backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Privacy-first RAG system
            </div>
            <h1 className="text-5xl font-extrabold leading-tight text-white">
              Chat with your documents,{" "}
              <span className="bg-gradient-to-r from-amber-200 via-pink-200 to-amber-200 bg-clip-text text-transparent animate-gradient">
                intelligently.
              </span>
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-white/70">
              Upload PDFs, Word docs, or text files. Ask questions and get
              answers that cite the exact page and passage. Every claim verified,
              every source traceable. When in doubt, the system says so.
            </p>
            <div className="mt-8 flex gap-4">
              <Link
                href="/sign-in"
                className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-brand-700 shadow-lg hover:bg-brand-50"
              >
                Get Started
              </Link>
              <a
                href="#architecture"
                className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/10"
              >
                How It Works
              </a>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-16 grid grid-cols-4 gap-6">
            {[
              { value: "3-Layer", label: "Privacy enforcement", sub: "Route + Repo + RLS" },
              { value: "8-Step", label: "Ingestion pipeline", sub: "Parse to activate" },
              { value: "Hybrid", label: "Search strategy", sub: "Vector + Full-text + RRF" },
              { value: "40-Case", label: "Evaluation set", sub: "Automated quality proof" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
              >
                <p className="text-2xl font-extrabold text-white">{s.value}</p>
                <p className="mt-1 text-sm font-medium text-white/70">{s.label}</p>
                <p className="text-xs text-white/40">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ ARCHITECTURE DIAGRAM ============ */}
      <section id="architecture" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
              System Design
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              Architecture Overview
            </h2>
            <p className="mt-3 text-base text-gray-500">
              Five moving parts around one Postgres. The API and the worker never
              call each other — they communicate through the database.
            </p>
          </div>

          {/* Visual architecture */}
          <div className="mt-12 grid gap-4 md:grid-cols-5">
            {archLayers.map((layer, i) => (
              <div key={layer.label} className="group relative">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md">
                  <div
                    className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${layer.color} text-sm font-bold text-white shadow-sm`}
                  >
                    {i + 1}
                  </div>
                  <h3 className="text-sm font-bold text-gray-800">
                    {layer.label}
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {layer.items.map((item) => (
                      <li
                        key={item}
                        className="text-xs text-gray-500"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                {/* Arrow */}
                {i < archLayers.length - 1 && (
                  <div className="absolute -right-3 top-1/2 hidden -translate-y-1/2 text-slate-300 md:block">
                    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Data flow diagram */}
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8">
            <h3 className="mb-6 text-center text-lg font-bold text-gray-800">
              Data Flow
            </h3>
            <div className="flex items-center justify-between gap-2 overflow-x-auto px-4">
              {[
                { label: "Browser", icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z", color: "bg-blue-100 text-blue-600" },
                { label: "Next.js", icon: "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6z", color: "bg-indigo-100 text-indigo-600" },
                { label: "Express API", icon: "M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2", color: "bg-purple-100 text-purple-600" },
                { label: "Postgres + pgvector", icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4", color: "bg-emerald-100 text-emerald-600" },
                { label: "pg-boss Worker", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z", color: "bg-amber-100 text-amber-600" },
                { label: "Gemini Flash Lite", icon: "M13 10V3L4 14h7v7l9-11h-7z", color: "bg-rose-100 text-rose-600" },
              ].map((node, i, arr) => (
                <div key={node.label} className="flex items-center gap-2">
                  <div className="flex flex-col items-center">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${node.color}`}>
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={node.icon} />
                      </svg>
                    </div>
                    <span className="mt-2 text-[10px] font-semibold text-gray-600">{node.label}</span>
                  </div>
                  {i < arr.length - 1 && (
                    <svg className="h-4 w-4 flex-shrink-0 text-slate-300" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ DECISIONS ============ */}
      <section id="decisions" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-700">
              Engineering Decisions
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              Five Decisions That Carry This System
            </h2>
            <p className="mt-3 text-base text-gray-500">
              Each choice has a clear reason. Restraint is part of the design.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {decisions.map((d) => (
              <div
                key={d.num}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-lg hover:border-brand-200"
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-purple-600 shadow-sm">
                    <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d.icon} />
                    </svg>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-brand-500">DECISION {d.num}</span>
                    <h3 className="text-sm font-bold text-gray-800">{d.title}</h3>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-gray-600">{d.desc}</p>
                <div className="mt-4 rounded-lg bg-brand-50 px-3 py-2">
                  <p className="text-xs font-medium text-brand-800">
                    <span className="font-bold">Why:</span> {d.why}
                  </p>
                </div>
              </div>
            ))}

            {/* What we rejected */}
            <div className="rounded-2xl border border-red-100 bg-red-50/50 p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500 shadow-sm">
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                  </svg>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-red-500">DELIBERATELY REJECTED</span>
                  <h3 className="text-sm font-bold text-gray-800">What We Said No To</h3>
                </div>
              </div>
              <ul className="space-y-2.5">
                {rejectedItems.map((r) => (
                  <li key={r.name} className="flex items-start gap-2">
                    <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <div>
                      <span className="text-xs font-semibold text-gray-700">{r.name}</span>
                      <p className="text-[10px] text-gray-500">{r.why}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ============ INGESTION PIPELINE ============ */}
      <section id="pipeline" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
              Ingestion Pipeline
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              8-Step Document Processing
            </h2>
            <p className="mt-3 text-base text-gray-500">
              Every uploaded file goes through this pipeline. Vision-based
              parsing handles tables and scans that text extraction misses.
            </p>
          </div>

          <div className="mt-12 grid gap-3 md:grid-cols-4">
            {pipeline.map((p) => (
              <div
                key={p.step}
                className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="absolute -top-3 left-4 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-xs font-bold text-white shadow-sm">
                  {p.step}
                </div>
                <h3 className="mt-2 text-sm font-bold text-gray-800">
                  {p.label}
                </h3>
                <p className="mt-1 text-xs text-gray-500">{p.desc}</p>
              </div>
            ))}
          </div>

          {/* Retrieval pipeline */}
          <div className="mt-16 text-center">
            <span className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
              Retrieval Pipeline
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              6-Step Question Answering
            </h2>
            <p className="mt-3 text-base text-gray-500">
              Step 4 is the key: a relevance gate that decides whether the model
              is called at all. This is how "wrong answer is worse than no
              answer" becomes code.
            </p>
          </div>

          <div className="mt-12 grid gap-3 md:grid-cols-6">
            {retrievalSteps.map((r) => (
              <div
                key={r.step}
                className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="absolute -top-3 left-4 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-xs font-bold text-white shadow-sm">
                  {r.step}
                </div>
                <h3 className="mt-2 text-xs font-bold text-gray-800">
                  {r.label}
                </h3>
                <p className="mt-1 text-[10px] leading-relaxed text-gray-500">
                  {r.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ PRIVACY ============ */}
      <section id="privacy" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
              Privacy & Security
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              3-Layer Tenant Isolation
            </h2>
            <p className="mt-3 text-base text-gray-500">
              Three independent layers enforce isolation. One bug in any single
              layer cannot leak data.
            </p>
          </div>

          <div className="mx-auto mt-12 max-w-2xl space-y-4">
            {privacyLayers.map((p, i) => (
              <div
                key={p.layer}
                className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div
                  className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${p.color} text-lg font-bold text-white shadow-sm`}
                >
                  {i + 1}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    {p.layer}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">
                    {p.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Security highlights */}
          <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-3">
            {[
              { title: "No document text in logs", desc: "Only IDs, counts and timings are logged. Document content never appears in traces or error messages." },
              { title: "Sanitized rendering", desc: "Answers allow no images, no raw HTML and no external links. CSP headers close the outbound channel." },
              { title: "Hard cascade deletes", desc: "Deleting a document removes the file, chunks, embeddings, citations and cache entries in one transaction." },
            ].map((h) => (
              <div key={h.title} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
                  <svg className="h-4 w-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-xs font-bold text-gray-800">{h.title}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-500">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ TECH STACK ============ */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
              Technology
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              Built With
            </h2>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {[
              { cat: "Frontend", items: ["Next.js 16 (App Router)", "React 19", "Tailwind CSS 4", "shadcn/ui components"] },
              { cat: "Backend", items: ["Express 5 + TypeScript", "Zod validation", "Pino logging", "Helmet security headers"] },
              { cat: "Database", items: ["Postgres 16 + pgvector", "Drizzle ORM", "Row-Level Security", "pg-boss job queue"] },
              { cat: "AI & Search", items: ["Gemini 3.5 Flash Lite", "Gemini Embedding 001", "Hybrid search + RRF", "Full-text + vector fusion"] },
            ].map((g) => (
              <div key={g.cat} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-sm font-bold text-gray-800">{g.cat}</h3>
                <ul className="mt-3 space-y-2">
                  {g.items.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs text-gray-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ ANALYSIS: STRENGTHS, LIMITATIONS & TRADE-OFFS ============ */}
      <section id="analysis" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-cyan-100 px-3 py-1 text-xs font-semibold text-cyan-700">
              Honest Analysis
            </span>
            <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
              Strengths, Limitations & Trade-offs
            </h2>
            <p className="mt-3 max-w-2xl mx-auto text-base text-gray-500">
              A production system demands honesty about what works, what doesn't, and what was deliberately traded away. Here is my analysis.
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {/* Strengths */}
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-7">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 shadow-sm">
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-900">Strengths</h3>
              </div>
              <ul className="space-y-3">
                {[
                  { title: "3-layer privacy enforcement", desc: "Route middleware, repository functions, and Postgres RLS create defense-in-depth. One bug in any layer cannot leak data." },
                  { title: "Atomic version swaps", desc: "New version activates only after full indexing completes. Users see v1 or v2, never a corrupt mix. Old chunks deleted immediately." },
                  { title: "Verified citations on every answer", desc: "Every claim is traced to a specific document, version, page, and quoted passage. Uncited claims are stripped automatically." },
                  { title: "Explicit abstention over hallucination", desc: "Relevance gate + citation verification means the system says 'not found' rather than fabricating answers." },
                  { title: "Single Postgres for everything", desc: "Vectors, full-text, rows, auth, and job queue in one database. Deletion and version swaps are single transactions, not distributed-consistency problems." },
                  { title: "Vision-based PDF parsing", desc: "LLM reads pages as images, handling tables, scanned PDFs, and complex layouts that text extraction misses." },
                  { title: "Hybrid search (Vector + FTS + RRF)", desc: "Vector search finds paraphrases, full-text finds exact codes and names. Reciprocal Rank Fusion combines both for better recall." },
                  { title: "Hard cascade deletes", desc: "Deleting a document removes file, chunks, embeddings, citations, and cache entries atomically. Zero orphaned references." },
                ].map((s) => (
                  <li key={s.title} className="flex items-start gap-2.5">
                    <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">{s.title}</span>
                      <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{s.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Limitations */}
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-7">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 shadow-sm">
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-900">Known Limitations</h3>
              </div>
              <ul className="space-y-3">
                {[
                  { title: "Gemini 3.5 Flash Lite as the sole LLM", desc: "Free-tier rate limits constrain throughput. Flash Lite is fast and cheap but less capable than Flash or Pro for complex reasoning. Answers to nuanced multi-hop questions may be shallower." },
                  { title: "No dedicated reranker model", desc: "Voyage rerank-2.5 was planned but not integrated due to API cost. Search results are ranked by RRF fusion scores alone, which may surface less relevant passages for ambiguous queries." },
                  { title: "Postgres full-text search is not true BM25", desc: "ts_rank uses a simplified TF-IDF, not full BM25 with document-length normalization. Keyword recall is good but not optimal for very long documents." },
                  { title: "No streaming answers", desc: "Responses are generated fully then returned. Users wait for the complete answer rather than seeing it token-by-token. This adds perceived latency on longer answers." },
                  { title: "Single-region, no CDN for uploads", desc: "File storage is local or single-bucket. Large PDFs upload through the API server rather than directly to signed S3 URLs. Latency increases for remote users." },
                  { title: "No PDF viewer with highlight", desc: "Citations show the quoted passage text but do not render the original PDF page with the text highlighted. This is a planned enhancement." },
                  { title: "Max 300 pages per document", desc: "A hard cap to keep ingestion cost and time bounded. Larger documents would need a split-and-merge strategy." },
                  { title: "No cross-document reasoning", desc: "Each chunk is retrieved independently. The system cannot answer questions that require synthesizing information across two separate documents in one pass." },
                ].map((l) => (
                  <li key={l.title} className="flex items-start gap-2.5">
                    <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                    <div>
                      <span className="text-sm font-semibold text-gray-800">{l.title}</span>
                      <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{l.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Trade-offs row */}
          <div className="mt-8 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-7">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 shadow-sm">
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">Deliberate Trade-offs</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { gave: "Semantic answer cache", got: "Correctness guarantee", reason: "A cache serves stale answers to look-alike questions. For a document Q&A system where precision matters, this is unacceptable. We re-run the full pipeline every time." },
                { gave: "Agent tools & web search", got: "Exfiltration-proof design", reason: "Documents are untrusted. Giving the LLM tools to call APIs or browse the web creates a data-exfiltration channel through injected prompts in uploaded PDFs." },
                { gave: "Separate vector database", got: "Transactional consistency", reason: "Two stores mean deletion and version swaps can half-fail. With pgvector in Postgres, every mutation is one ACID transaction." },
                { gave: "LangChain / LlamaIndex", got: "Full pipeline visibility", reason: "Frameworks hide prompts and retrieval logic. By writing every step ourselves, the pipeline is debuggable, testable, and reviewable line by line." },
                { gave: "RBAC roles & permissions", got: "Simpler security model", reason: "No sharing means every document has exactly one actor: its owner. A roles system would add complexity and new attack surface without solving any user problem." },
                { gave: "Real-time streaming (SSE)", got: "Simpler architecture", reason: "Full generation then verify approach ensures citation checks run before the user sees anything. Streaming would require post-hoc correction of already-displayed text." },
              ].map((t) => (
                <div key={t.gave} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">Gave up</span>
                    <span className="font-medium text-gray-500">{t.gave}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">Got</span>
                    <span className="font-medium text-gray-700">{t.got}</span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-gray-500">{t.reason}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Model choice callout */}
          <div className="mt-8 rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50 to-brand-50 p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-brand-600 shadow-sm">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900">Why Gemini 3.5 Flash Lite?</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">
                  The system was initially built on <strong>Gemini 3.5 Flash</strong> for higher quality. We switched to <strong>Flash Lite</strong> due to free-tier daily rate limits being exhausted during development and testing. Flash Lite provides generous free-tier quotas with strong performance for structured extraction tasks like PDF transcription, query rewriting, and document summarization. The trade-off is slightly lower reasoning depth on complex multi-hop questions.
                </p>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">
                  The architecture makes this a <strong>one-line swap</strong> — the model router table in <code className="rounded bg-purple-100 px-1.5 py-0.5 text-xs font-mono text-purple-800">packages/llm/router.ts</code> maps every task to its model. Upgrading to Flash, Pro, or even a different provider requires changing only that table. Embeddings use <strong>Gemini Embedding 001</strong> (768-dim, dimensionality-reduced from 3072) for the vector column.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="bg-gradient-to-r from-brand-600 via-purple-600 to-brand-700 py-16">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <h2 className="text-3xl font-extrabold text-white">
            Ready to try it?
          </h2>
          <p className="mt-3 text-lg text-white/70">
            Upload your documents and start asking questions. Every answer
            will cite the exact page and passage.
          </p>
          <Link
            href="/sign-in"
            className="mt-8 inline-block rounded-xl bg-white px-8 py-3 text-sm font-bold text-brand-700 shadow-lg hover:bg-brand-50"
          >
            Get Started Free
          </Link>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-purple-600">
                <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="text-sm font-bold text-gray-700">DocChat</span>
            </div>
            <p className="text-xs text-gray-400">
              Built with Next.js, Express, Postgres, pgvector, Drizzle,
              Gemini &amp; Voyage AI
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
