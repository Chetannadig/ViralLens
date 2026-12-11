export type Task =
  | "transcribe_pages"
  | "contextualize_chunk"
  | "summarize_document"
  | "screen_ai_instructions"
  | "rewrite_query"
  | "answer"
  | "judge_eval";

export interface RequestCtx {
  userId: string;
  requestId?: string;
}

export interface GenerateInput {
  system?: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string | ContentBlock[];
  }>;
  maxTokens?: number;
  temperature?: number;
}

export type ContentBlock =
  | { type: "text"; text: string }
  | {
      type: "document";
      source: { type: "base64"; mediaType: string; data: string };
    };

export interface StreamEvent {
  type: "text_delta" | "citation" | "done" | "error";
  text?: string;
  citation?: {
    documentId: string;
    versionId: string;
    page: number;
    quote: string;
  };
  answerState?: "answered" | "partial" | "not_found";
}

export interface RerankHit {
  index: number;
  relevanceScore: number;
}
