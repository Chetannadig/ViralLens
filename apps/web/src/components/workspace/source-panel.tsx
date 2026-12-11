"use client";

import type { Citation } from "@/lib/api";

interface Props {
  citation: Citation | null;
  onClose: () => void;
}

export function SourcePanel({ citation, onClose }: Props) {
  if (!citation) return null;

  return (
    <aside className="flex h-full w-80 flex-col border-l border-gray-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-gray-700">Source</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>

      {/* Citation details */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-4">
          {/* Page info */}
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-sm font-medium text-gray-600">
              Page {citation.page}
            </span>
          </div>

          {/* Quote */}
          <div>
            <h4 className="mb-2 text-xs font-medium uppercase text-gray-400">
              Quoted passage
            </h4>
            <blockquote className="rounded border-l-3 border-blue-400 bg-blue-50 py-2 pl-3 pr-2 text-sm leading-relaxed text-gray-700">
              {citation.quote}
            </blockquote>
          </div>

          {/* Metadata */}
          <div className="space-y-2 text-xs text-gray-400">
            <p>Document ID: {citation.documentId.slice(0, 8)}...</p>
            <p>Version ID: {citation.versionId.slice(0, 8)}...</p>
            <p>Chunk ID: {citation.chunkId.slice(0, 8)}...</p>
          </div>
        </div>
      </div>

      {/* Placeholder for PDF viewer */}
      <div className="border-t border-gray-100 px-4 py-3">
        <p className="text-center text-xs text-gray-300">
          PDF viewer will appear here
        </p>
      </div>
    </aside>
  );
}
