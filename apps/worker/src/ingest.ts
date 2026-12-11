import { readFile } from "node:fs/promises";
import pino from "pino";
import {
  updateVersionStatus,
  getVersion,
  activateVersion,
  insertChunks,
  upsertSummary,
} from "@docchat/db";
import { embed, generate } from "@docchat/llm";
import { SUMMARIZE_DOCUMENT_V1 } from "@docchat/prompts";

const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: { paths: ["content", "text"], censor: "[REDACTED]" },
});

interface IngestJobData {
  versionId: string;
  documentId: string;
  userId: string;
}

/** Simple token count heuristic: words / 0.75 */
function estimateTokens(text: string): number {
  return Math.ceil(text.split(/\s+/).length / 0.75);
}

/** Extract text from file based on MIME type */
async function extractText(
  filePath: string,
  mimeType: string,
): Promise<{ text: string; pageCount: number }> {
  const buffer = await readFile(filePath);

  if (mimeType === "text/plain" || mimeType === "text/markdown") {
    const text = buffer.toString("utf-8");
    // Estimate pages: ~3000 chars per page
    const pageCount = Math.max(1, Math.ceil(text.length / 3000));
    return { text, pageCount };
  }

  if (mimeType === "application/pdf") {
    // For PDF: try to extract text. In production, would use pdf-lib + LLM.
    // For now, attempt basic text extraction or treat as placeholder
    const text = buffer.toString("utf-8").replace(/[^\x20-\x7E\n\r\t]/g, " ");
    if (text.trim().length < 50) {
      return {
        text: "[PDF content - requires Anthropic API for full extraction. Upload a .txt or .md file for immediate processing.]",
        pageCount: 1,
      };
    }
    const pageCount = Math.max(1, Math.ceil(text.length / 3000));
    return { text, pageCount };
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    // For DOCX: would use mammoth in production
    return {
      text: "[DOCX content - requires mammoth library for extraction. Upload a .txt or .md file for immediate processing.]",
      pageCount: 1,
    };
  }

  throw new Error(`Unsupported MIME type: ${mimeType}`);
}

/** Structure-based chunking */
function chunkText(
  text: string,
  maxTokens = 500,
): Array<{
  content: string;
  pageStart: number;
  pageEnd: number;
  sectionPath: string;
  kind: "text" | "table";
  tokenCount: number;
}> {
  const lines = text.split("\n");
  const chunks: Array<{
    content: string;
    pageStart: number;
    pageEnd: number;
    sectionPath: string;
    kind: "text" | "table";
    tokenCount: number;
  }> = [];

  let currentChunk = "";
  let currentSection = "Document";
  const sectionStack: string[] = [];
  let currentPage = 1;
  let chunkStartPage = 1;

  function flushChunk() {
    const trimmed = currentChunk.trim();
    if (!trimmed) return;
    const isTable =
      trimmed.includes("|") &&
      trimmed.split("\n").filter((l) => l.includes("|")).length > 2;
    chunks.push({
      content: trimmed,
      pageStart: chunkStartPage,
      pageEnd: currentPage,
      sectionPath: sectionStack.length > 0 ? sectionStack.join(" > ") : currentSection,
      kind: isTable ? "table" : "text",
      tokenCount: estimateTokens(trimmed),
    });
    currentChunk = "";
    chunkStartPage = currentPage;
  }

  for (const line of lines) {
    // Track page markers
    const pageMatch = /^<page\s+(\d+)>/.exec(line);
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1]!, 10);
      continue;
    }

    // Track headings
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      flushChunk();
      const level = headingMatch[1]!.length;
      const title = headingMatch[2]!.trim();
      // Adjust section stack
      while (sectionStack.length >= level) sectionStack.pop();
      sectionStack.push(title);
      currentSection = title;
    }

    currentChunk += line + "\n";

    // Check if chunk is getting too large
    if (estimateTokens(currentChunk) >= maxTokens) {
      flushChunk();
    }
  }

  flushChunk();

  // If no chunks were created, create one from the whole text
  if (chunks.length === 0 && text.trim()) {
    chunks.push({
      content: text.trim(),
      pageStart: 1,
      pageEnd: 1,
      sectionPath: "Document",
      kind: "text",
      tokenCount: estimateTokens(text),
    });
  }

  return chunks;
}

/** Summarize document using LLM (graceful degradation) */
async function summarizeDocument(
  text: string,
  userId: string,
): Promise<{ summary: string; topics: string[]; suggestedQuestions: string[] } | null> {
  try {
    // Take first ~2000 chars for summary
    const excerpt = text.slice(0, 2000);
    const result = await generate(
      "summarize_document",
      {
        system: SUMMARIZE_DOCUMENT_V1,
        messages: [{ role: "user", content: excerpt }],
        maxTokens: 500,
        temperature: 0,
      },
      { userId },
    );

    const parsed = JSON.parse(result.text);
    return {
      summary: parsed.summary ?? "Document uploaded successfully.",
      topics: parsed.topics ?? [],
      suggestedQuestions: parsed.suggested_questions ?? [],
    };
  } catch {
    // Graceful degradation: generate a basic summary
    const wordCount = text.split(/\s+/).length;
    return {
      summary: `Document with approximately ${wordCount} words.`,
      topics: ["Uploaded document"],
      suggestedQuestions: ["What is this document about?"],
    };
  }
}

export async function handleIngestVersion(data: IngestJobData) {
  const { versionId, documentId, userId } = data;
  logger.info({ versionId, documentId }, "Starting ingestion");

  try {
    // 1. Get version info
    const version = await getVersion(userId, versionId);
    if (!version) {
      logger.error({ versionId }, "Version not found");
      return;
    }

    // 2. Update progress
    await updateVersionStatus(userId, versionId, {
      status: "parsing",
      progress: "Extracting text...",
    });

    // 3. Extract text
    const { text, pageCount } = await extractText(
      version.storageKey,
      version.mimeType,
    );

    await updateVersionStatus(userId, versionId, {
      status: "parsing",
      progress: `Extracted ${pageCount} pages`,
      pageCount,
    });

    // 4. Chunk
    await updateVersionStatus(userId, versionId, {
      status: "indexing",
      progress: "Chunking text...",
    });

    const textChunks = chunkText(text);
    logger.info(
      { versionId, chunkCount: textChunks.length },
      "Chunking complete",
    );

    // 5. Generate embeddings (graceful degradation)
    await updateVersionStatus(userId, versionId, {
      status: "indexing",
      progress: `Embedding ${textChunks.length} chunks...`,
    });

    const chunkTexts = textChunks.map((c) => c.content);
    let embeddings: number[][] = [];
    try {
      embeddings = await embed("document", chunkTexts, { userId });
    } catch {
      logger.warn({ versionId }, "Embedding failed, continuing without vectors");
      embeddings = chunkTexts.map(() => []);
    }

    // 6. Insert chunks
    await updateVersionStatus(userId, versionId, {
      status: "indexing",
      progress: "Storing chunks...",
    });

    const chunkRows = textChunks.map((c, i) => ({
      versionId,
      documentId,
      ordinal: i,
      pageStart: c.pageStart,
      pageEnd: c.pageEnd,
      sectionPath: c.sectionPath,
      kind: c.kind,
      content: c.content,
      tokenCount: c.tokenCount,
      embedding: embeddings[i] && embeddings[i].length > 0 ? embeddings[i] : undefined,
    }));

    await insertChunks(userId, chunkRows);

    // 7. Summarize
    await updateVersionStatus(userId, versionId, {
      status: "indexing",
      progress: "Generating summary...",
    });

    const summaryResult = await summarizeDocument(text, userId);
    if (summaryResult) {
      await upsertSummary(userId, versionId, summaryResult);
    }

    // 8. Activate version (makes chunks searchable, sets document active version)
    await activateVersion(userId, versionId, documentId);

    logger.info(
      { versionId, documentId, chunkCount: textChunks.length },
      "Ingestion complete",
    );
  } catch (err) {
    logger.error({ err, versionId }, "Ingestion failed");
    await updateVersionStatus(userId, versionId, {
      status: "failed",
      error: err instanceof Error ? err.message : "Unknown error",
    }).catch(() => {});
  }
}
