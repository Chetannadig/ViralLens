const BASE = "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

// Documents
export interface DocVersion {
  id: string;
  versionNo: number;
  status: string;
  progress: string | null;
  pageCount: number | null;
  mimeType: string;
  aiInstructionsFlag: boolean;
  createdAt: string;
}

export interface DocSummary {
  versionId: string;
  summary: string;
  topics: string[];
  suggestedQuestions: string[];
}

export interface Doc {
  id: string;
  title: string;
  activeVersionId: string | null;
  createdAt: string;
  activeVersion: DocVersion | null;
  summary: DocSummary | null;
}

export interface DocDetail extends Doc {
  versions: DocVersion[];
}

export const listDocuments = () => request<Doc[]>("/api/documents");
export const getDocument = (id: string) => request<DocDetail>(`/api/documents/${id}`);
export const createDocument = (title: string) =>
  request<Doc>("/api/documents", { method: "POST", body: JSON.stringify({ title }) });
export const renameDocument = (id: string, title: string) =>
  request<Doc>(`/api/documents/${id}`, { method: "PATCH", body: JSON.stringify({ title }) });
export const deleteDocument = (id: string) =>
  request<{ deleted: boolean }>(`/api/documents/${id}`, { method: "DELETE" });

// Conversations
export interface Conversation {
  id: string;
  title: string | null;
  scope: string[] | null;
  createdAt: string;
}

export interface Citation {
  id: string;
  documentId: string;
  versionId: string;
  chunkId: string;
  page: number;
  quote: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  answerState: "answered" | "partial" | "not_found" | null;
  model: string | null;
  createdAt: string;
  citations: Citation[];
}

export const listConversations = () => request<Conversation[]>("/api/conversations");
export const createConversation = (scope?: string[]) =>
  request<Conversation>("/api/conversations", {
    method: "POST",
    body: JSON.stringify({ scope }),
  });
export const getMessages = (convId: string) =>
  request<Message[]>(`/api/conversations/${convId}/messages`);
export const sendMessage = (convId: string, content: string) =>
  request<{ userMessage: Message; assistantMessage: Message }>(
    `/api/conversations/${convId}/messages`,
    { method: "POST", body: JSON.stringify({ content }) },
  );
export const updateConversationScope = (convId: string, scope: string[] | null) =>
  request<Conversation>(`/api/conversations/${convId}/scope`, {
    method: "PATCH",
    body: JSON.stringify({ scope }),
  });
export const deleteConversation = (convId: string) =>
  request<{ deleted: boolean }>(`/api/conversations/${convId}`, { method: "DELETE" });
