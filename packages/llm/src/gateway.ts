import { GoogleGenerativeAI, type Content, type Part } from "@google/generative-ai";
import { getModelForTask, getTimeoutForTask } from "./router.js";
import type {
  Task,
  GenerateInput,
  RequestCtx,
  StreamEvent,
  RerankHit,
  ContentBlock,
} from "./types.js";

function getClient(): GoogleGenerativeAI {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenerativeAI(apiKey);
}

/** Convert our ContentBlock[] to Gemini Part[]. */
function toParts(content: string | ContentBlock[]): Part[] {
  if (typeof content === "string") {
    return [{ text: content }];
  }
  return content.map((block) => {
    if (block.type === "text") {
      return { text: block.text };
    }
    return {
      inlineData: {
        mimeType: block.source.mediaType,
        data: block.source.data,
      },
    };
  });
}

/** Convert our messages to Gemini contents format. */
function toContents(
  messages: GenerateInput["messages"],
): Content[] {
  return messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: toParts(m.content),
  }));
}

/**
 * Non-streaming generation. Returns the full text response plus token usage.
 */
export async function generate(
  task: Task,
  input: GenerateInput,
  _ctx: RequestCtx,
): Promise<{ text: string; tokensIn: number; tokensOut: number }> {
  const client = getClient();
  const modelName = getModelForTask(task);
  const timeout = getTimeoutForTask(task);

  const model = client.getGenerativeModel({
    model: modelName,
    ...(input.system ? { systemInstruction: input.system } : {}),
    generationConfig: {
      maxOutputTokens: input.maxTokens ?? 4096,
      ...(input.temperature != null ? { temperature: input.temperature } : {}),
    },
  });

  const contents = toContents(input.messages);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const result = await model.generateContent(
      { contents },
      { signal: controller.signal },
    );
    clearTimeout(timer);

    const response = result.response;
    const text = response.text();
    const usage = response.usageMetadata;

    return {
      text,
      tokensIn: usage?.promptTokenCount ?? 0,
      tokensOut: usage?.candidatesTokenCount ?? 0,
    };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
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
  const client = getClient();
  const modelName = getModelForTask(task);
  const timeout = getTimeoutForTask(task);

  const model = client.getGenerativeModel({
    model: modelName,
    ...(input.system ? { systemInstruction: input.system } : {}),
    generationConfig: {
      maxOutputTokens: input.maxTokens ?? 4096,
      ...(input.temperature != null ? { temperature: input.temperature } : {}),
    },
  });

  const contents = toContents(input.messages);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let fullText = "";

  try {
    const result = await model.generateContentStream(
      { contents },
      { signal: controller.signal },
    );

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        fullText += text;
        yield { type: "text_delta", text };
      }
    }

    clearTimeout(timer);
    const answerState = parseAnswerState(fullText);
    yield { type: "done", answerState };
  } catch (err) {
    clearTimeout(timer);
    yield {
      type: "error",
      text: err instanceof Error ? err.message : "Unknown streaming error",
    };
  }
}

/**
 * Generate embeddings using the Gemini embedding API.
 * Uses text-embedding-004 for both documents and queries.
 * Returns empty arrays if GEMINI_API_KEY is not set.
 */
export async function embed(
  kind: "document" | "query",
  texts: string[],
  _ctx: RequestCtx,
): Promise<number[][]> {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) {
    console.warn("[llm/embed] GEMINI_API_KEY not set, returning empty embeddings");
    return texts.map(() => []);
  }

  if (texts.length === 0) return [];

  // Use REST API directly to support outputDimensionality=768 to match our vector(768) column
  const BATCH_SIZE = 100;
  const EMBED_DIM = 768;
  const allEmbeddings: number[][] = [];

  const taskType = kind === "document"
    ? "RETRIEVAL_DOCUMENT"
    : "RETRIEVAL_QUERY";

  try {
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const body = {
        requests: batch.map((text) => ({
          model: "models/gemini-embedding-001",
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: EMBED_DIM,
        })),
      };

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Embedding API ${res.status}: ${errBody.slice(0, 200)}`);
      }

      const data = (await res.json()) as { embeddings: Array<{ values: number[] }> };
      allEmbeddings.push(...data.embeddings.map((e) => e.values));
    }
    return allEmbeddings;
  } catch (err) {
    console.warn("[llm/embed] Gemini embedding error:", err instanceof Error ? err.message : err);
    return texts.map(() => []);
  }
}

/**
 * Rerank passages. Gemini doesn't have a native rerank API,
 * so we fall back to original order (sorted by search score).
 */
export async function rerank(
  _query: string,
  passages: string[],
  _ctx: RequestCtx,
): Promise<RerankHit[]> {
  // No native rerank in Gemini — return original order from search
  return passages.map((_, index) => ({ index, relevanceScore: 1 - index * 0.01 }));
}
