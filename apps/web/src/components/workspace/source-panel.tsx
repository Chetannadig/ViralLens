"use client";

import type { Citation } from "@/lib/api";

interface Props {
  citation: Citation | null;
  onClose: () => void;
}

export function SourcePanel({ citation, onClose }: Props) {
  if (!citation) return null;

  return (
    <aside className="flex h-full w-80 flex-col border-l border-slate-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-50">
            <svg className="h-3.5 w-3.5 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-gray-800">Source</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>

      {/* Citation details */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-5">
          {/* Page badge */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 ring-1 ring-brand-200">
              <svg
                className="h-4 w-4 text-brand-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <span className="text-sm font-bold text-brand-700">
                Page {citation.page}
              </span>
            </div>
          </div>

          {/* Quote */}
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              Quoted passage
            </h4>
            <blockquote className="rounded-xl border-l-4 border-brand-400 bg-gradient-to-r from-brand-50 to-purple-50 py-3 pl-4 pr-3 text-sm leading-relaxed text-gray-700">
              {citation.quote}
            </blockquote>
          </div>

          {/* Metadata */}
          <div className="rounded-xl bg-slate-50 p-3">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
              Reference IDs
            </h4>
            <div className="space-y-1.5 text-xs text-gray-500">
              <div className="flex items-center justify-between">
                <span>Document</span>
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                  {citation.documentId.slice(0, 8)}
                </code>
              </div>
              <div className="flex items-center justify-between">
                <span>Version</span>
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                  {citation.versionId.slice(0, 8)}
                </code>
              </div>
              <div className="flex items-center justify-between">
                <span>Chunk</span>
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                  {citation.chunkId.slice(0, 8)}
                </code>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
