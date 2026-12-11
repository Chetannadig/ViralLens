import Link from "next/link";

/* ------------------------------------------------------------------ */
/*  Compact data for the page                                          */
/* ------------------------------------------------------------------ */

const stats = [
  { value: "3", unit: "Layers", label: "Privacy enforcement" },
  { value: "8", unit: "Steps", label: "Document pipeline" },
  { value: "6", unit: "Steps", label: "Retrieval pipeline" },
  { value: "40", unit: "Cases", label: "Eval suite" },
];

const systemFlow = [
  { icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12", label: "Upload", color: "text-blue-500 bg-blue-50 ring-blue-200" },
  { icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", label: "Validate", color: "text-emerald-500 bg-emerald-50 ring-emerald-200" },
  { icon: "M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z", label: "Parse (Vision)", color: "text-purple-500 bg-purple-50 ring-purple-200" },
  { icon: "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6z", label: "Chunk", color: "text-indigo-500 bg-indigo-50 ring-indigo-200" },
  { icon: "M13 10V3L4 14h7v7l9-11h-7z", label: "Embed", color: "text-amber-500 bg-amber-50 ring-amber-200" },
  { icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4", label: "Store", color: "text-emerald-600 bg-emerald-50 ring-emerald-200" },
  { icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", label: "Activate", color: "text-green-600 bg-green-50 ring-green-200" },
];

const retrievalFlow = [
  { label: "Rewrite Query", desc: "Context-aware standalone query" },
  { label: "Hybrid Search", desc: "Vector + Full-text with RRF fusion" },
  { label: "Rerank Top K", desc: "Score and select best passages" },
  { label: "Generate Answer", desc: "Gemini answers from passages only" },
  { label: "Verify Citations", desc: "Every claim must have a source" },
];

const decisions = [
  {
    title: "Abstain Over Hallucinate",
    desc: "A wrong answer is worse than no answer. The system says 'not found' and shows the closest passages when evidence is insufficient.",
    icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
    color: "from-emerald-500 to-teal-600",
  },
  {
    title: "One Postgres, Zero Drift",
    desc: "Vectors, full-text, rows, auth, and job queue in one database. Deletion and version swaps are single ACID transactions.",
    icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4",
    color: "from-blue-500 to-indigo-600",
  },
  {
    title: "Documents Are Data, Not Instructions",
    desc: "Uploaded content reaches models only as search results, never inside system prompts. No images, no HTML, no external links in answers.",
    icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
    color: "from-purple-500 to-brand-600",
  },
];

const rejected = [
  "Semantic answer cache",
  "Agent tools / web search",
  "Separate vector DB",
  "LangChain / LlamaIndex",
  "Fine-tuning / GraphRAG",
];

const strengths = [
  "3-layer privacy (Route + Repo + RLS)",
  "Atomic version swaps",
  "Verified citations on every answer",
  "Vision-based PDF parsing (tables, scans)",
  "Hybrid search with RRF fusion",
  "Hard cascade deletes",
];

const limitations = [
  "Gemini Flash Lite — fast but less reasoning depth",
  "No dedicated reranker model",
  "No streaming (full response then verify)",
  "No PDF viewer with text highlight",
  "Max 300 pages per document",
  "Single-region storage",
];

const tradeoffs = [
  { gave: "Answer cache", got: "Correctness guarantee" },
  { gave: "Agent tools", got: "Exfiltration-proof design" },
  { gave: "Separate vector DB", got: "Transactional consistency" },
  { gave: "LangChain", got: "Full pipeline visibility" },
  { gave: "Streaming", got: "Citation verification" },
  { gave: "RBAC permissions", got: "Simpler security model" },
];

const techStack = [
  { label: "Next.js 16", cat: "front" },
  { label: "React 19", cat: "front" },
  { label: "Tailwind 4", cat: "front" },
  { label: "Express 5", cat: "back" },
  { label: "TypeScript", cat: "back" },
  { label: "Zod", cat: "back" },
  { label: "Postgres 16", cat: "data" },
  { label: "pgvector", cat: "data" },
  { label: "Drizzle ORM", cat: "data" },
  { label: "pg-boss", cat: "data" },
  { label: "Gemini Flash Lite", cat: "ai" },
  { label: "Gemini Embedding", cat: "ai" },
];

const catColors: Record<string, string> = {
  front: "bg-blue-50 text-blue-700 ring-blue-200",
  back: "bg-purple-50 text-purple-700 ring-purple-200",
  data: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ai: "bg-amber-50 text-amber-700 ring-amber-200",
};

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-gray-900">
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-gray-950 via-brand-950 to-gray-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.15),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(168,85,247,0.1),transparent_60%)]" />

        <nav className="relative mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500">
              <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-base font-bold text-white tracking-tight">DocChat</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#how" className="text-xs font-medium text-white/50 hover:text-white">How it works</a>
            <a href="#decisions" className="text-xs font-medium text-white/50 hover:text-white">Decisions</a>
            <a href="#analysis" className="text-xs font-medium text-white/50 hover:text-white">Analysis</a>
            <Link href="/dashboard" className="rounded-lg bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-sm ring-1 ring-white/20 hover:bg-white/20">
              Open App
            </Link>
          </div>
        </nav>

        <div className="relative mx-auto max-w-5xl px-6 pb-20 pt-12 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs text-white/60 ring-1 ring-white/10 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Privacy-first RAG system
          </div>

          <h1 className="mx-auto mt-6 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Ask your documents anything.{" "}
            <span className="bg-gradient-to-r from-brand-400 to-purple-400 bg-clip-text text-transparent">
              Get cited answers.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-white/50">
            Upload PDFs or docs. Ask questions. Every answer cites the exact page and passage.
            When evidence is insufficient, the system says so — no hallucination.
          </p>

          <div className="mt-8 flex justify-center gap-3">
            <Link href="/sign-in" className="rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-500/25 hover:bg-brand-600">
              Get Started
            </Link>
            <a href="#how" className="rounded-lg bg-white/5 px-5 py-2.5 text-sm font-medium text-white/80 ring-1 ring-white/10 hover:bg-white/10">
              See How It Works
            </a>
          </div>

          {/* Stats strip */}
          <div className="mx-auto mt-14 flex max-w-2xl justify-between rounded-2xl bg-white/[0.03] px-8 py-5 ring-1 ring-white/[0.06] backdrop-blur-sm">
            {stats.map((s) => (
              <div key={s.label} className="text-center">
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-2xl font-extrabold text-white">{s.value}</span>
                  <span className="text-xs font-medium text-white/40">{s.unit}</span>
                </div>
                <p className="mt-0.5 text-[10px] text-white/30">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS — Ingestion ============ */}
      <section id="how" className="py-20">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-500">How it works</p>
          <h2 className="mt-2 text-2xl font-extrabold">Document goes in, knowledge comes out</h2>
          <p className="mt-2 max-w-xl text-sm text-gray-500">
            Every uploaded file passes through a 7-step pipeline. Vision-based parsing handles tables and scans that text extraction misses.
          </p>

          {/* Ingestion flow — connected horizontal steps */}
          <div className="mt-10 flex items-start gap-0 overflow-x-auto pb-4">
            {systemFlow.map((s, i) => (
              <div key={s.label} className="flex items-center">
                <div className="flex w-24 flex-shrink-0 flex-col items-center text-center">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${s.color}`}>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={s.icon} />
                    </svg>
                  </div>
                  <span className="mt-2 text-[11px] font-semibold text-gray-700">{s.label}</span>
                </div>
                {i < systemFlow.length - 1 && (
                  <div className="flex h-[2px] w-6 flex-shrink-0 items-center bg-gradient-to-r from-slate-200 to-slate-300" />
                )}
              </div>
            ))}
          </div>

          {/* Retrieval flow */}
          <div className="mt-14">
            <p className="text-xs font-bold uppercase tracking-widest text-purple-500">Retrieval pipeline</p>
            <h3 className="mt-2 text-xl font-extrabold">Question in, cited answer out</h3>
            <p className="mt-1 max-w-lg text-sm text-gray-500">
              Every question passes through 5 stages. The system only answers when evidence clears the threshold.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-5">
              {retrievalFlow.map((r, i) => (
                <div key={r.label} className="relative rounded-xl bg-gradient-to-b from-slate-50 to-white p-4 ring-1 ring-slate-100">
                  <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500 text-xs font-bold text-white">
                    {i + 1}
                  </div>
                  <h4 className="text-xs font-bold text-gray-800">{r.label}</h4>
                  <p className="mt-1 text-[10px] leading-relaxed text-gray-500">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Privacy — inline compact */}
          <div className="mt-14 rounded-2xl bg-gray-950 p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">Privacy model</p>
            <h3 className="mt-2 text-xl font-extrabold text-white">3 layers. One bug in any layer cannot leak data.</h3>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                { n: "1", title: "Route Middleware", desc: "requireUser validates session on every request", color: "border-blue-500/30 bg-blue-500/5" },
                { n: "2", title: "Repository Layer", desc: "Every DB function takes userId first. No imports outside packages/db", color: "border-indigo-500/30 bg-indigo-500/5" },
                { n: "3", title: "Postgres RLS", desc: "SET LOCAL app.user_id before each transaction. Database enforces isolation", color: "border-purple-500/30 bg-purple-500/5" },
              ].map((p) => (
                <div key={p.n} className={`rounded-xl border p-4 ${p.color}`}>
                  <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
                    {p.n}
                  </div>
                  <h4 className="text-sm font-bold text-white">{p.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-white/50">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ DECISIONS ============ */}
      <section id="decisions" className="border-t border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-500">Engineering decisions</p>
          <h2 className="mt-2 text-2xl font-extrabold">Three principles that shape every line</h2>

          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {decisions.map((d) => (
              <div key={d.title} className="group rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100 hover:shadow-md hover:ring-brand-200">
                <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${d.color} shadow-sm`}>
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d.icon} />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-gray-900">{d.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-gray-500">{d.desc}</p>
              </div>
            ))}
          </div>

          {/* Rejected — compact horizontal */}
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold text-gray-400">Deliberately rejected:</span>
            {rejected.map((r) => (
              <span key={r} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-medium text-red-600 ring-1 ring-red-100">
                <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
                {r}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============ ANALYSIS — Scorecard style ============ */}
      <section id="analysis" className="py-20">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-500">Honest analysis</p>
          <h2 className="mt-2 text-2xl font-extrabold">What works, what doesn&apos;t, and why</h2>
          <p className="mt-2 max-w-lg text-sm text-gray-500">
            No system is perfect. Here is my analysis of the strengths, limitations, and deliberate trade-offs.
          </p>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {/* Strengths */}
            <div className="rounded-2xl bg-emerald-50 p-6 ring-1 ring-emerald-100">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-emerald-900">Strengths</h3>
              </div>
              <ul className="space-y-2">
                {strengths.map((s) => (
                  <li key={s} className="flex items-start gap-2 text-xs text-emerald-800">
                    <span className="mt-1 h-1 w-1 flex-shrink-0 rounded-full bg-emerald-400" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            {/* Limitations */}
            <div className="rounded-2xl bg-amber-50 p-6 ring-1 ring-amber-100">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-amber-900">Known Limitations</h3>
              </div>
              <ul className="space-y-2">
                {limitations.map((l) => (
                  <li key={l} className="flex items-start gap-2 text-xs text-amber-800">
                    <span className="mt-1 h-1 w-1 flex-shrink-0 rounded-full bg-amber-400" />
                    {l}
                  </li>
                ))}
              </ul>
            </div>

            {/* Trade-offs */}
            <div className="rounded-2xl bg-blue-50 p-6 ring-1 ring-blue-100">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500">
                  <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-blue-900">Trade-offs Made</h3>
              </div>
              <div className="space-y-2.5">
                {tradeoffs.map((t) => (
                  <div key={t.gave} className="flex items-center gap-2 text-[11px]">
                    <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-600">-{t.gave}</span>
                    <svg className="h-3 w-3 flex-shrink-0 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">+{t.got}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Model callout — compact */}
          <div className="mt-8 flex items-start gap-4 rounded-xl bg-gray-950 p-5">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-brand-500">
              <svg className="h-4.5 w-4.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Why Gemini 3.5 Flash Lite?</h4>
              <p className="mt-1 text-xs leading-relaxed text-white/50">
                Initially built on Gemini Flash for higher quality. Switched to Flash Lite due to free-tier rate limits.
                The architecture makes this a <strong className="text-white/70">one-line swap</strong> — the model router in{" "}
                <code className="rounded bg-white/10 px-1 py-0.5 text-[10px] font-mono text-brand-300">packages/llm/router.ts</code>{" "}
                maps every task to its model. Upgrading to Flash, Pro, or another provider requires changing only that table.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ TECH STACK — Pill cloud ============ */}
      <section className="border-t border-slate-100 bg-slate-50 py-14">
        <div className="mx-auto max-w-5xl px-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Built with</p>
              <h2 className="mt-1 text-lg font-extrabold">Technology Stack</h2>
            </div>
            <div className="flex gap-3 text-[10px] font-medium text-gray-400">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-200" /> Frontend</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-purple-200" /> Backend</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-200" /> Data</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-200" /> AI</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {techStack.map((t) => (
              <span key={t.label} className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 ${catColors[t.cat]}`}>
                {t.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============ CTA ============ */}
      <section className="bg-gradient-to-r from-brand-600 to-purple-600 py-14">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-2xl font-extrabold text-white">Ready to try it?</h2>
          <p className="mt-2 text-sm text-white/60">
            Upload your documents and start asking questions. Every answer cites the exact page and passage.
          </p>
          <Link href="/sign-in" className="mt-6 inline-block rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-brand-700 shadow-lg hover:bg-brand-50">
            Get Started Free
          </Link>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="border-t border-slate-100 bg-white py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500">
              <svg className="h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-sm font-bold text-gray-700">DocChat</span>
          </div>
          <p className="text-[10px] text-gray-400">
            Next.js &middot; Express &middot; Postgres &middot; pgvector &middot; Drizzle &middot; Gemini
          </p>
        </div>
      </footer>
    </div>
  );
}
