"use client";

import { useSession, signOut } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { useDocuments } from "@/hooks/use-documents";
import { useConversations, useMessages } from "@/hooks/use-conversations";
import { DocumentSidebar } from "@/components/workspace/document-sidebar";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { SourcePanel } from "@/components/workspace/source-panel";
import type { Citation, Conversation } from "@/lib/api";

export default function DashboardPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  // Document state
  const {
    docs,
    loading: docsLoading,
    refresh: refreshDocs,
    create: createDoc,
    remove: removeDoc,
    rename: renameDoc,
  } = useDocuments();

  // Scope: which documents to search
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());

  // Conversation state
  const {
    conversations,
    refresh: refreshConvs,
    create: createConv,
    remove: removeConv,
  } = useConversations();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const activeConv =
    conversations.find((c) => c.id === activeConvId) ?? null;

  // Messages
  const {
    messages,
    loading: msgsLoading,
    sending,
    send,
  } = useMessages(activeConvId);

  // Source panel
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  // Auth guard
  useEffect(() => {
    if (!isPending && !session) {
      router.push("/sign-in");
    }
  }, [isPending, session, router]);

  // Create conversation on first message if none active
  const handleSend = useCallback(
    async (content: string) => {
      let convId = activeConvId;
      if (!convId) {
        const scope =
          selectedDocIds.size > 0 ? Array.from(selectedDocIds) : undefined;
        const conv = await createConv(scope);
        convId = conv.id;
        setActiveConvId(conv.id);
      }
      // We need to send the message after setting the conversation
      // The useMessages hook will pick up the new convId
    },
    [activeConvId, selectedDocIds, createConv],
  );

  // Better approach: handle new chat creation + send in sequence
  const handleSendMessage = useCallback(
    async (content: string) => {
      if (activeConvId) {
        await send(content);
        await refreshConvs();
        return;
      }
      // Create conversation first, then send
      const scope =
        selectedDocIds.size > 0 ? Array.from(selectedDocIds) : undefined;
      const conv = await createConv(scope);
      setActiveConvId(conv.id);
      // We need to wait for the useMessages hook to pick up the new ID
      // So we do the send directly via API
      const { sendMessage } = await import("@/lib/api");
      await sendMessage(conv.id, content);
      // Refresh to get the messages
      await refreshConvs();
    },
    [activeConvId, selectedDocIds, createConv, send, refreshConvs],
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
      // Create version record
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

      // For local dev without S3, upload the file directly to the ingest endpoint
      // In production this would go to a signed S3 URL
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
        // Trigger ingestion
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

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="flex h-screen flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold text-gray-900">DocChat</h1>
          <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500">
            {docs.length} docs
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">{session.user.email}</span>
          <button
            type="button"
            onClick={() => signOut().then(() => router.push("/sign-in"))}
            className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-500 hover:bg-gray-50"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* 3-pane workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Document library */}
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
        />

        {/* Center: Chat */}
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
        />

        {/* Right: Source panel */}
        <SourcePanel
          citation={activeCitation}
          onClose={() => setActiveCitation(null)}
        />
      </div>
    </div>
  );
}
