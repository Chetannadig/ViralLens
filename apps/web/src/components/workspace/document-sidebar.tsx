"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { Doc } from "@/lib/api";

const ACCEPTED_TYPES = ".pdf,.docx,.txt,.md";
const ACCEPTED_MIME = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
]);

interface Props {
  docs: Doc[];
  loading: boolean;
  selectedDocIds: Set<string>;
  onToggleDoc: (id: string) => void;
  onSelectAll: () => void;
  onCreate: (title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRename: (id: string, title: string) => Promise<void>;
  onUpload: (docId: string, file: File) => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
}

function StatusBadge({ status }: { status: string | undefined }) {
  if (!status)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500">
        <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
        No file
      </span>
    );
  const map: Record<string, { label: string; dotCls: string; bgCls: string; textCls: string }> = {
    uploaded: {
      label: "Uploaded",
      dotCls: "bg-blue-500",
      bgCls: "bg-blue-50",
      textCls: "text-blue-700",
    },
    parsing: {
      label: "Parsing...",
      dotCls: "bg-amber-500 animate-pulse",
      bgCls: "bg-amber-50",
      textCls: "text-amber-700",
    },
    indexing: {
      label: "Indexing...",
      dotCls: "bg-amber-500 animate-pulse",
      bgCls: "bg-amber-50",
      textCls: "text-amber-700",
    },
    ready: {
      label: "Ready",
      dotCls: "bg-emerald-500",
      bgCls: "bg-emerald-50",
      textCls: "text-emerald-700",
    },
    failed: {
      label: "Failed",
      dotCls: "bg-red-500",
      bgCls: "bg-red-50",
      textCls: "text-red-700",
    },
    superseded: {
      label: "Old",
      dotCls: "bg-gray-400",
      bgCls: "bg-gray-50",
      textCls: "text-gray-500",
    },
  };
  const info = map[status] ?? {
    label: status,
    dotCls: "bg-gray-400",
    bgCls: "bg-gray-50",
    textCls: "text-gray-500",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${info.bgCls} ${info.textCls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.dotCls}`} />
      {info.label}
    </span>
  );
}

function filterValidFiles(files: FileList | File[]): File[] {
  return Array.from(files).filter((f) => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    return (
      ACCEPTED_MIME.has(f.type) ||
      ext === "pdf" ||
      ext === "docx" ||
      ext === "txt" ||
      ext === "md"
    );
  });
}

function FileIcon({ mimeType }: { mimeType?: string }) {
  const isPdf = mimeType?.includes("pdf");
  const isDoc = mimeType?.includes("wordprocessing") || mimeType?.includes("docx");
  const color = isPdf ? "text-red-500" : isDoc ? "text-blue-500" : "text-gray-400";

  return (
    <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${
      isPdf ? "from-red-50 to-red-100" : isDoc ? "from-blue-50 to-blue-100" : "from-gray-50 to-gray-100"
    }`}>
      <svg className={`h-5 w-5 ${color}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    </div>
  );
}

export function DocumentSidebar({
  docs,
  loading,
  selectedDocIds,
  onToggleDoc,
  onSelectAll,
  onCreate,
  onDelete,
  onRename,
  onUpload,
  onUploadFiles,
}: Props) {
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);
  const uploadDocIdRef = useRef<string | null>(null);
  const dragCountRef = useRef(0);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "u") {
        e.preventDefault();
        multiFileInputRef.current?.click();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleCreate() {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await onCreate(newTitle.trim());
      setNewTitle("");
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  }

  async function handleRename(id: string) {
    if (!editTitle.trim()) return;
    await onRename(id, editTitle.trim());
    setEditingId(null);
  }

  function handleUploadClick(docId: string) {
    uploadDocIdRef.current = docId;
    setMenuOpenId(null);
    fileInputRef.current?.click();
  }

  async function handleSingleFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    const docId = uploadDocIdRef.current;
    if (!file || !docId) return;
    await onUpload(docId, file);
    e.target.value = "";
    uploadDocIdRef.current = null;
  }

  async function handleMultiFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    if (!e.target.files?.length) return;
    const valid = filterValidFiles(e.target.files);
    if (valid.length === 0) return;
    setUploading(true);
    try {
      await onUploadFiles(valid);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCountRef.current++;
    if (dragCountRef.current === 1) setDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCountRef.current--;
    if (dragCountRef.current === 0) setDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragCountRef.current = 0;
      setDragging(false);
      const valid = filterValidFiles(e.dataTransfer.files);
      if (valid.length === 0) return;
      setUploading(true);
      try {
        await onUploadFiles(valid);
      } finally {
        setUploading(false);
      }
    },
    [onUploadFiles],
  );

  return (
    <aside
      className="flex h-full w-[280px] flex-col border-r border-slate-200 bg-white"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-bold text-gray-800">Library</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => multiFileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-500 to-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:from-brand-600 hover:to-brand-700 disabled:opacity-50"
            title="Upload files (Ctrl+U)"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </div>

      {/* Scope toggle */}
      <div className="border-b border-slate-100 px-4 py-2">
        <button
          type="button"
          onClick={onSelectAll}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-brand-600"
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
            />
          </svg>
          {selectedDocIds.size === 0
            ? "All documents in scope"
            : `${selectedDocIds.size} selected (click to clear)`}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="border-b border-slate-100 px-4 py-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Document title..."
            autoFocus
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg px-3 py-1 text-xs text-gray-500 hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={ACCEPTED_TYPES}
        onChange={handleSingleFileChange}
      />
      <input
        ref={multiFileInputRef}
        type="file"
        className="hidden"
        accept={ACCEPTED_TYPES}
        multiple
        onChange={handleMultiFileChange}
      />

      {/* Drag overlay */}
      {dragging && (
        <div className="mx-3 my-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-brand-400 bg-brand-50 py-8">
          <div className="mb-2 rounded-full bg-brand-100 p-3">
            <svg
              className="h-8 w-8 text-brand-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>
          <p className="text-sm font-semibold text-brand-700">
            Drop files to upload
          </p>
          <p className="text-[10px] text-brand-500">PDF, DOCX, TXT, MD</p>
        </div>
      )}

      {/* Document list */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {loading ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="rounded-full bg-gradient-to-br from-brand-50 to-purple-50 p-4">
              <svg
                className="h-10 w-10 text-brand-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">
                No documents yet
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Drop files here or click Upload
              </p>
              <p className="text-[10px] text-gray-300">
                PDF, DOCX, TXT, MD &middot; Ctrl+U
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-1">
            {docs.map((doc) => (
              <li
                key={doc.id}
                className={`group relative rounded-xl px-3 py-2.5 ${
                  selectedDocIds.has(doc.id)
                    ? "bg-brand-50 ring-1 ring-brand-200"
                    : "hover:bg-slate-50"
                }`}
              >
                {editingId === doc.id ? (
                  <div>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.currentTarget.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(doc.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      onBlur={() => handleRename(doc.id)}
                      autoFocus
                      className="w-full rounded-lg border border-brand-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-200"
                    />
                  </div>
                ) : (
                  <div
                    className="flex cursor-pointer items-start gap-2.5"
                    onClick={() => onToggleDoc(doc.id)}
                  >
                    <FileIcon mimeType={doc.activeVersion?.mimeType} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-gray-800">
                          {doc.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <StatusBadge status={doc.activeVersion?.status} />
                      </div>
                      {doc.summary && (
                        <p className="mt-1 truncate text-[11px] text-gray-400">
                          {doc.summary.topics.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Context menu button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                  }}
                  className="absolute right-2 top-2 hidden rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 group-hover:block"
                >
                  <svg
                    className="h-4 w-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>

                {/* Dropdown menu */}
                {menuOpenId === doc.id && (
                  <div className="absolute right-2 top-8 z-10 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                    <button
                      type="button"
                      onClick={() => handleUploadClick(doc.id)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-gray-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      Upload new version
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(doc.id);
                        setEditTitle(doc.title);
                        setMenuOpenId(null);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-gray-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Rename
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Delete this document?")) {
                          onDelete(doc.id);
                        }
                        setMenuOpenId(null);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
