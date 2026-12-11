import Anthropic from "@anthropic-ai/sdk";
import { getModelForTask, getTimeoutForTask } from "./router.js";
import type {
  Task,
  GenerateInput,
  RequestCtx,
  StreamEvent,
  RerankHit,
  ContentBlock,
} from "./types.js";

const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY from env

/** Map our ContentBlock to Anthropic SDK content blocks. */
function toAnthropicContent(
  content: string | ContentBlock[],
): Anthropic.MessageCreateParams["messages"][number]["content"] {
  if (typeof content === "string") {
    return content;
  }
  return content.map((block) => {
    if (block.type === "text") {
      return { type: "text" as const, text: block.text };
    }
    return {
      type: "document" as const,
      source: {
        type: "base64" as const,
        media_type: block.source.mediaType as "application/pdf",
        data: block.source.data,
      },
    };
  });
}

/**
 * Non-streaming generation. Returns the full text response plus token usage.
 */
export async function generate(
  task: Task,
  input: GenerateInput,
  _ctx: RequestCtx,
): Promise<{ text: string; tokensIn: number; tokensOut: number }> {
  const model = getModelForTask(task);
  const timeout = getTimeoutForTask(task);

  const messages: Anthropic.MessageCreateParams["messages"] = input.messages.map(
    (m) => ({
      role: m.role,
      content: toAnthropicContent(m.content),
    }),
  );

  const response = await anthropic.messages.create(
    {
      model,
      max_tokens: input.maxTokens ?? 4096,
      ...(input.temperature != null ? { temperature: input.temperature } : {}),
      ...(input.system ? { system: input.system } : {}),
      messages,
    },
    { timeout },
  );

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");

  return {
    text,
    tokensIn: response.usage.input_tokens,
    tokensOut: response.usage.output_tokens,
  };
}

/** Parse answer_state from the last line of a response. */
function parseAnswerState(
  text: string,
): "answered" | "partial" | "not_found" | undefined {
  const match = /<answer_state>(answered|partial|not_found)<\/answer_state>/.exec(
    text,
  );
  if (match?.[1] === "answered" || match?.[1] === "partial" || match?.[1] === "not_found") {
    return match[1];
  }
  return undefined;
}

/**
 * Streaming generation. Yields text_delta events as they arrive,
 * then a done event with the parsed answer_state.
 */
export async function* stream(
  task: Task,
  input: GenerateInput,
  _ctx: RequestCtx,
): AsyncGenerator<StreamEvent> {
  const model = getModelForTask(task);
  const timeout = getTimeoutForTask(task);

  const messages: Anthropic.MessageCreateParams["messages"] = input.messages.map(
    (m) => ({
      role: m.role,
      content: toAnthropicContent(m.content),
    }),
  );

  const response = anthropic.messages.stream(
    {
      model,
      max_tokens: input.maxTokens ?? 4096,
      ...(input.temperature != null ? { temperature: input.temperature } : {}),
      ...(input.system ? { system: input.system } : {}),
      messages,
    },
    { timeout },
  );

  let fullText = "";

  try {
    for await (const event of response) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        fullText += event.delta.text;
        yield { type: "text_delta", text: event.delta.text };
      }
    }

    const answerState = parseAnswerState(fullText);
    yield { type: "done", answerState };
  } catch (err) {
    yield {
      type: "error",
      text: err instanceof Error ? err.message : "Unknown streaming error",
    };
  }
}

/**
 * Generate embeddings using the Voyage API.
 * Uses voyage-3-large for document chunks, voyage-3-lite for queries.
 * Returns empty arrays if VOYAGE_API_KEY is not set (graceful degradation).
 */
export async function embed(
  kind: "document" | "query",
  texts: string[],
  _ctx: RequestCtx,
): Promise<number[][]> {
  const apiKey = process.env["VOYAGE_API_KEY"];
  if (!apiKey) {
    console.warn("[llm/embed] VOYAGE_API_KEY not set, returning empty embeddings");
    return texts.map(() => []);
  }

  if (texts.length === 0) {
    return [];
  }

  const model = kind === "document" ? "voyage-3-large" : "voyage-3-lite";

  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: texts,
      input_type: kind === "document" ? "document" : "query",
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "unknown error");
    console.warn(`[llm/embed] Voyage API error ${response.status}: ${errorText}`);
    return texts.map(() => []);
  }

  const data = (await response.json()) as {
    data: Array<{ embedding: number[] }>;
  };
  return data.data.map((d) => d.embedding);
}

/**
 * Rerank passages using the Voyage rerank API.
 * Returns passages sorted by relevance score.
 * Falls back to original order if VOYAGE_API_KEY is not set.
 */
export async function rerank(
  query: string,
  passages: string[],
  _ctx: RequestCtx,
): Promise<RerankHit[]> {
  const apiKey = process.env["VOYAGE_API_KEY"];
  if (!apiKey) {
    console.warn("[llm/rerank] VOYAGE_API_KEY not set, returning original order");
    return passages.map((_, index) => ({ index, relevanceScore: 1 - index * 0.01 }));
  }

  if (passages.length === 0) {
    return [];
  }

  const response = await fetch("https://api.voyageai.com/v1/rerank", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "rerank-2",
      query,
      documents: passages,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "unknown error");
    console.warn(`[llm/rerank] Voyage API error ${response.status}: ${errorText}`);
    return passages.map((_, index) => ({ index, relevanceScore: 1 - index * 0.01 }));
  }

  const data = (await response.json()) as {
    results: Array<{ index: number; relevance_score: number }>;
  };
  return data.results.map((r) => ({
    index: r.index,
    relevanceScore: r.relevance_score,
  }));
}
