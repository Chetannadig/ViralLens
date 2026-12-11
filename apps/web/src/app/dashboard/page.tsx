"use client";

import { useSession, signOut } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import { useDocuments } from "@/hooks/use-documents";
import { useConversations, useMessages } from "@/hooks/use-conversations";
import { DocumentSidebar } from "@/components/workspace/document-sidebar";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { SourcePanel } from "@/components/workspace/source-panel";
import type { Citation, Conversation } from "@/lib/api";
import { createDocument, updateConversationScope } from "@/lib/api";

export default function DashboardPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  const {
    docs,
    loading: docsLoading,
    refresh: refreshDocs,
    create: createDoc,
    remove: removeDoc,
    rename: renameDoc,
  } = useDocuments();

  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());

  const {
    conversations,
    refresh: refreshConvs,
    create: createConv,
    remove: removeConv,
  } = useConversations();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const activeConv =
    conversations.find((c) => c.id === activeConvId) ?? null;

  const {
    messages,
    loading: msgsLoading,
    sending,
    send,
    refresh: refreshMsgs,
    updateMessages,
    setSending,
  } = useMessages(activeConvId);

  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const scopeSyncRef = useRef(false); // prevent loop when syncing scope

  useEffect(() => {
    if (!isPending && !session) {
      router.push("/sign-in");
    }
  }, [isPending, session, router]);

  // Sync selectedDocIds FROM conversation scope when switching conversations
  useEffect(() => {
    if (!activeConv) return;
    scopeSyncRef.current = true;
    if (activeConv.scope && activeConv.scope.length > 0) {
      setSelectedDocIds(new Set(activeConv.scope));
    } else {
      setSelectedDocIds(new Set());
    }
    // Allow scope sync after a tick
    setTimeout(() => { scopeSyncRef.current = false; }, 0);
  }, [activeConvId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync selectedDocIds TO conversation scope when user changes selection
  useEffect(() => {
    if (!activeConvId || scopeSyncRef.current) return;
    const scope = selectedDocIds.size > 0 ? Array.from(selectedDocIds) : null;
    updateConversationScope(activeConvId, scope).catch(() => {});
  }, [selectedDocIds, activeConvId]);

  // Poll for document status updates while any doc is processing
  useEffect(() => {
    const hasProcessing = docs.some(
      (d) =>
        d.activeVersion &&
        ["uploaded", "parsing", "indexing"].includes(d.activeVersion.status),
    );
    if (!hasProcessing) return;
    const interval = setInterval(refreshDocs, 3000);
    return () => clearInterval(interval);
  }, [docs, refreshDocs]);

  const handleSendMessage = useCallback(
    async (content: string) => {
      try {
        if (activeConvId) {
          await send(content);
          await refreshConvs();
          return;
        }
        // New conversation: create, show optimistic user message, send, display response
        const scope =
          selectedDocIds.size > 0 ? Array.from(selectedDocIds) : undefined;
        const conv = await createConv(scope);
        setActiveConvId(conv.id);

        // Show optimistic user message immediately
        const optimisticUserMsg: import("@/lib/api").Message = {
          id: "temp-" + Date.now(),
          conversationId: conv.id,
          role: "user",
          content,
          answerState: null,
          model: null,
          createdAt: new Date().toISOString(),
          citations: [],
        };
        updateMessages([optimisticUserMsg]);
        setSending(true);

        try {
          const { sendMessage: apiSend } = await import("@/lib/api");
          const { userMessage, assistantMessage } = await apiSend(conv.id, content);
          updateMessages([userMessage, assistantMessage]);
        } finally {
          setSending(false);
        }
        await refreshConvs();
      } catch (err) {
        setSending(false);
        console.error("Failed to send message:", err);
      }
    },
    [activeConvId, selectedDocIds, createConv, send, refreshConvs, updateMessages, setSending],
  );

  const handleNewChat = useCallback(() => {
    setActiveConvId(null);
    setActiveCitation(null);
  }, []);

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConvId(id);
    setActiveCitation(null);
  }, []);

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      await removeConv(id);
      if (activeConvId === id) {
        setActiveConvId(null);
      }
    },
    [removeConv, activeConvId],
  );

  const handleToggleDoc = useCallback((id: string) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedDocIds(new Set());
  }, []);

  const handleUpload = useCallback(
    async (docId: string, file: File) => {
      const res = await fetch(`/api/documents/${docId}/versions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: file.type || "application/pdf",
          fileName: file.name,
        }),
      });
      if (!res.ok) {
        alert("Failed to create version");
        return;
      }
      const { version } = await res.json();

      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch(
        `/api/documents/${docId}/versions/${version.id}/upload`,
        {
          method: "POST",
          credentials: "include",
          body: formData,
        },
      );

      if (uploadRes.ok) {
        await fetch(
          `/api/documents/${docId}/versions/${version.id}/ingest`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      await refreshDocs();
    },
    [refreshDocs],
  );

  const handleUploadFiles = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const title = file.name.replace(/\.[^.]+$/, "") || file.name;
        const doc = await createDocument(title);

        const res = await fetch(`/api/documents/${doc.id}/versions`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mimeType: file.type || "application/pdf",
            fileName: file.name,
          }),
        });
        if (!res.ok) continue;
        const { version } = await res.json();

        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await fetch(
          `/api/documents/${doc.id}/versions/${version.id}/upload`,
          { method: "POST", credentials: "include", body: formData },
        );

        if (uploadRes.ok) {
          await fetch(
            `/api/documents/${doc.id}/versions/${version.id}/ingest`,
            {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }
      await refreshDocs();
    },
    [refreshDocs],
  );

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-purple-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-brand-200 border-t-brand-600" />
          <p className="text-sm font-medium text-gray-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-2.5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-purple-600 shadow-sm">
              <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-brand-600 to-purple-600 bg-clip-text text-transparent">
              DocChat
            </h1>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1">
            <div className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            <span className="text-xs font-medium text-brand-700">
              {docs.length} {docs.length === 1 ? "document" : "documents"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/"
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            Home
          </a>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-purple-500 text-[10px] font-bold text-white">
              {session.user.name?.[0]?.toUpperCase() ?? session.user.email?.[0]?.toUpperCase() ?? "U"}
            </div>
            <span className="text-xs font-medium text-gray-600">
              {session.user.name ?? session.user.email}
            </span>
          </div>
          <button
            type="button"
            onClick={() => signOut().then(() => router.push("/sign-in"))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* 3-pane workspace */}
      <div className="flex flex-1 overflow-hidden">
        <DocumentSidebar
          docs={docs}
          loading={docsLoading}
          selectedDocIds={selectedDocIds}
          onToggleDoc={handleToggleDoc}
          onSelectAll={handleSelectAll}
          onCreate={async (title) => {
            await createDoc(title);
          }}
          onDelete={removeDoc}
          onRename={renameDoc}
          onUpload={handleUpload}
          onUploadFiles={handleUploadFiles}
        />

        <ChatPanel
          conversation={activeConv}
          messages={messages}
          loading={msgsLoading}
          sending={sending}
          onSend={handleSendMessage}
          onNewChat={handleNewChat}
          onCitationClick={setActiveCitation}
          conversations={conversations}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          scopedDocs={
            selectedDocIds.size > 0
              ? docs.filter((d) => selectedDocIds.has(d.id)).map((d) => d.title)
              : null
          }
          totalDocs={docs.length}
        />

        <SourcePanel
          citation={activeCitation}
          onClose={() => setActiveCitation(null)}
        />
      </div>
    </div>
  );
}
