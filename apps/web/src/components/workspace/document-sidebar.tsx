"use client";

import { useState, useRef } from "react";
import type { Doc } from "@/lib/api";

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
}

function StatusBadge({ status }: { status: string | undefined }) {
  if (!status) return <span className="text-xs text-gray-400">No file</span>;
  const map: Record<string, { label: string; cls: string }> = {
    uploaded: { label: "Uploaded", cls: "bg-blue-100 text-blue-700" },
    parsing: { label: "Parsing", cls: "bg-yellow-100 text-yellow-700" },
    indexing: { label: "Indexing", cls: "bg-yellow-100 text-yellow-700" },
    ready: { label: "Ready", cls: "bg-green-100 text-green-700" },
    failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
    superseded: { label: "Old", cls: "bg-gray-100 text-gray-500" },
  };
  const info = map[status] ?? { label: status, cls: "bg-gray-100 text-gray-500" };
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${info.cls}`}>
      {info.label}
    </span>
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
}: Props) {
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadDocId, setUploadDocId] = useState<string | null>(null);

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
    setUploadDocId(docId);
    setMenuOpenId(null);
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !uploadDocId) return;
    await onUpload(uploadDocId, file);
    e.target.value = "";
    setUploadDocId(null);
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-gray-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-gray-700">Documents</h2>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="rounded bg-gray-900 px-2 py-1 text-xs font-medium text-white hover:bg-gray-800"
        >
          + New
        </button>
      </div>

      {/* Scope toggle */}
      <div className="border-b border-gray-100 px-4 py-2">
        <button
          type="button"
          onClick={onSelectAll}
          className="text-xs text-gray-500 hover:text-gray-700"
        >
          {selectedDocIds.size === 0 ? "All documents in scope" : `${selectedDocIds.size} selected`}
          {selectedDocIds.size > 0 && " (click to clear)"}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="border-b border-gray-100 px-4 py-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Document title..."
            autoFocus
            className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-gray-500 focus:outline-none"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="rounded bg-gray-900 px-2 py-1 text-xs text-white hover:bg-gray-800 disabled:opacity-50"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded px-2 py-1 text-xs text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".pdf,.docx,.txt,.md"
        onChange={handleFileChange}
      />

      {/* Document list */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="space-y-3 p-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-gray-100" />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-400">
            No documents yet. Click &quot;+ New&quot; to create one.
          </div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {docs.map((doc) => (
              <li
                key={doc.id}
                className={`group relative px-4 py-3 hover:bg-gray-50 ${
                  selectedDocIds.has(doc.id) ? "bg-blue-50" : ""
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
                      className="w-full rounded border border-gray-300 px-2 py-1 text-sm"
                    />
                  </div>
                ) : (
                  <div
                    className="cursor-pointer"
                    onClick={() => onToggleDoc(doc.id)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate text-sm font-medium text-gray-800">
                        {doc.title}
                      </span>
                      <StatusBadge status={doc.activeVersion?.status} />
                    </div>
                    {doc.summary && (
                      <p className="mt-1 truncate text-xs text-gray-400">
                        {doc.summary.topics.join(", ")}
                      </p>
                    )}
                    <p className="mt-0.5 text-[10px] text-gray-300">
                      {new Date(doc.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                )}

                {/* Context menu button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpenId(menuOpenId === doc.id ? null : doc.id);
                  }}
                  className="absolute right-2 top-2 hidden rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 group-hover:block"
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>

                {/* Dropdown menu */}
                {menuOpenId === doc.id && (
                  <div className="absolute right-2 top-8 z-10 w-36 rounded border border-gray-200 bg-white py-1 shadow-lg">
                    <button
                      type="button"
                      onClick={() => handleUploadClick(doc.id)}
                      className="block w-full px-3 py-1.5 text-left text-xs text-gray-700 hover:bg-gray-50"
                    >
                      Upload file
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(doc.id);
                        setEditTitle(doc.title);
                        setMenuOpenId(null);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-gray-700 hover:bg-gray-50"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Delete this document?")) {
                          onDelete(doc.id);
                        }
                        setMenuOpenId(null);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                    >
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
