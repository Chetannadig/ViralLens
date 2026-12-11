"use client";

import { useState, useRef, useEffect } from "react";
import type { Message, Citation, Conversation } from "@/lib/api";

interface Props {
  conversation: Conversation | null;
  messages: Message[];
  loading: boolean;
  sending: boolean;
  onSend: (content: string) => Promise<void>;
  onNewChat: () => void;
  onCitationClick: (citation: Citation) => void;
  conversations: Conversation[];
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

function AnswerStateBadge({ state }: { state: string | null }) {
  if (!state || state === "answered") return null;
  const map: Record<string, { label: string; cls: string }> = {
    partial: {
      label: "Partial answer - some claims could not be verified",
      cls: "bg-yellow-50 text-yellow-700 border-yellow-200",
    },
    not_found: {
      label: "Not found in your documents",
      cls: "bg-orange-50 text-orange-700 border-orange-200",
    },
  };
  const info = map[state];
  if (!info) return null;
  return (
    <div className={`mt-1 rounded border px-2 py-1 text-xs ${info.cls}`}>
      {info.label}
    </div>
  );
}

function CitationChip({
  citation,
  onClick,
}: {
  citation: Citation;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 hover:bg-blue-100"
      title={citation.quote}
    >
      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      p.{citation.page}
    </button>
  );
}

function MessageBubble({
  message,
  onCitationClick,
}: {
  message: Message;
  onCitationClick: (c: Citation) => void;
}) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-lg px-4 py-2.5 ${
          isUser
            ? "bg-gray-900 text-white"
            : "bg-white text-gray-800 shadow-sm border border-gray-100"
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {message.content}
        </p>
        {!isUser && message.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {message.citations.map((c) => (
              <CitationChip
                key={c.id}
                citation={c}
                onClick={() => onCitationClick(c)}
              />
            ))}
          </div>
        )}
        {!isUser && <AnswerStateBadge state={message.answerState} />}
      </div>
    </div>
  );
}

export function ChatPanel({
  conversation,
  messages,
  loading,
  sending,
  onSend,
  onNewChat,
  onCitationClick,
  conversations,
  onSelectConversation,
  onDeleteConversation,
}: Props) {
  const [input, setInput] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    await onSend(text);
  }

  return (
    <div className="flex h-full flex-1 flex-col bg-gray-50">
      {/* Chat header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            title="Chat history"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          <h3 className="text-sm font-medium text-gray-700">
            {conversation?.title ?? "New conversation"}
          </h3>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="rounded bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200"
        >
          + New chat
        </button>
      </div>

      {/* Chat history dropdown */}
      {showHistory && (
        <div className="absolute left-72 top-[105px] z-20 w-72 rounded-b border border-gray-200 bg-white shadow-lg">
          <div className="max-h-64 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-3 text-xs text-gray-400">No conversations yet</p>
            ) : (
              <ul className="divide-y divide-gray-50">
                {conversations.map((c) => (
                  <li
                    key={c.id}
                    className="group flex items-center justify-between px-3 py-2 hover:bg-gray-50"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(c.id);
                        setShowHistory(false);
                      }}
                      className="flex-1 truncate text-left text-xs text-gray-700"
                    >
                      {c.title ?? "Untitled"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(c.id)}
                      className="hidden rounded p-1 text-gray-300 hover:text-red-500 group-hover:block"
                    >
                      <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {!conversation ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="rounded-full bg-gray-100 p-4">
              <svg className="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <h3 className="mt-3 text-sm font-medium text-gray-700">
              Ask a question about your documents
            </h3>
            <p className="mt-1 text-xs text-gray-400">
              Upload documents first, then ask questions. Answers will cite specific pages.
            </p>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded bg-gray-100" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-gray-400">Type a question below to start</p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onCitationClick={onCitationClick}
              />
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-lg border border-gray-100 bg-white px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-gray-300" style={{ animationDelay: "0ms" }} />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-gray-300" style={{ animationDelay: "150ms" }} />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-gray-300" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 bg-white px-4 py-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.currentTarget.value)}
            placeholder={
              conversation
                ? "Ask a question about your documents..."
                : "Start a new conversation to ask questions"
            }
            disabled={!conversation || sending}
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none disabled:bg-gray-50 disabled:text-gray-400"
          />
          <button
            type="submit"
            disabled={!conversation || !input.trim() || sending}
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
