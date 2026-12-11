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
  scopedDocs: string[] | null; // null = all documents
  totalDocs: number;
}

function AnswerStateBadge({ state }: { state: string | null }) {
  if (!state || state === "answered") return null;
  const map: Record<string, { label: string; icon: string; cls: string }> = {
    partial: {
      label: "Partial answer - some claims could not be verified",
      icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
    },
    not_found: {
      label: "Not found in your documents",
      icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
      cls: "bg-orange-50 text-orange-700 border-orange-200",
    },
  };
  const info = map[state];
  if (!info) return null;
  return (
    <div
      className={`mt-2 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${info.cls}`}
    >
      <svg className="h-3.5 w-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={info.icon} />
      </svg>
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
      className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 hover:ring-brand-300"
      title={citation.quote}
    >
      <svg
        className="h-3 w-3"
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
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} animate-slide-up`}
    >
      {!isUser && (
        <div className="mr-2 mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-600">
          <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
      )}
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 ${
          isUser
            ? "bg-gradient-to-br from-brand-600 to-brand-700 text-white shadow-md shadow-brand-200"
            : "bg-white text-gray-800 shadow-sm ring-1 ring-slate-100"
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {message.content}
        </p>
        {!isUser && message.citations.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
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
  scopedDocs,
  totalDocs,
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
    <div className="flex h-full flex-1 flex-col bg-gradient-to-b from-slate-50 to-white">
      {/* Chat header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white/80 px-5 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className={`rounded-lg p-1.5 ${
              showHistory
                ? "bg-brand-50 text-brand-600"
                : "text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            }`}
            title="Chat history"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>
          <div>
            <h3 className="text-sm font-semibold text-gray-800">
              {conversation?.title ?? "New conversation"}
            </h3>
            <div className="flex items-center gap-2">
              {conversation && (
                <p className="text-[10px] text-gray-400">
                  {new Date(conversation.createdAt).toLocaleString()}
                </p>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-600">
                <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                {scopedDocs
                  ? scopedDocs.length === 1
                    ? scopedDocs[0]
                    : `${scopedDocs.length} docs selected`
                  : `All ${totalDocs} documents`}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-500 to-purple-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:from-brand-600 hover:to-purple-700"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New chat
        </button>
      </div>

      {/* Chat history dropdown */}
      {showHistory && (
        <div className="absolute left-[280px] top-[105px] z-20 w-72 rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="text-xs font-semibold text-gray-700">Recent conversations</p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-4 text-center text-xs text-gray-400">
                No conversations yet
              </p>
            ) : (
              <ul className="py-1">
                {conversations.map((c) => (
                  <li
                    key={c.id}
                    className="group flex items-center justify-between px-3 py-2 hover:bg-brand-50"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(c.id);
                        setShowHistory(false);
                      }}
                      className="flex-1 truncate text-left text-xs text-gray-700 group-hover:text-brand-700"
                    >
                      {c.title ?? "Untitled"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(c.id)}
                      className="hidden rounded p-1 text-gray-300 hover:text-red-500 group-hover:block"
                    >
                      <svg
                        className="h-3 w-3"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                          clipRule="evenodd"
                        />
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
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {!conversation && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="animate-float rounded-2xl bg-gradient-to-br from-brand-100 via-purple-100 to-pink-50 p-6">
              <svg
                className="h-12 w-12 text-brand-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                />
              </svg>
            </div>
            <h3 className="mt-5 text-lg font-bold text-gray-800">
              Ask anything about your documents
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
              Type a question below to start. Every answer will cite the exact
              page and passage it came from.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[
                "What are the key points?",
                "Summarize the main findings",
                "What does section 3 say?",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q)}
                  className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm ring-1 ring-slate-200 hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : loading && messages.length === 0 ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-slate-100"
              />
            ))}
          </div>
        ) : messages.length === 0 && !sending ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-gray-400">
              Type a question below to start
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onCitationClick={onCitationClick}
              />
            ))}
            {sending && (
              <div className="flex items-start gap-2 animate-slide-up">
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-600">
                  <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100">
                  <div className="flex gap-1.5">
                    <span
                      className="h-2 w-2 animate-bounce rounded-full bg-brand-400"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="h-2 w-2 animate-bounce rounded-full bg-brand-400"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="h-2 w-2 animate-bounce rounded-full bg-brand-400"
                      style={{ animationDelay: "300ms" }}
                    />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-200 bg-white px-5 py-4">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask a question about your documents..."
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 pr-10 text-sm focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-50"
            />
            <svg
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-brand-700 hover:to-brand-800 disabled:opacity-40 disabled:shadow-none"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
