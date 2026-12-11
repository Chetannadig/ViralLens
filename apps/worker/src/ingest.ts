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
import { chunk } from "@docchat/rag";
import { SUMMARIZE_DOCUMENT_V1 } from "@docchat/prompts";
import { validateFile } from "./validate.js";
import { parsePdf } from "./parse-pdf.js";
import { parseDocx } from "./parse-docx.js";

const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: { paths: ["content", "text"], censor: "[REDACTED]" },
});

interface IngestJobData {
  versionId: string;
  documentId: string;
  userId: string;
}

/** Progress helper — updates the version row so the UI can poll. */
async function progress(
  userId: string,
  versionId: string,
  status: "parsing" | "indexing",
  message: string,
  pageCount?: number,
) {
  await updateVersionStatus(userId, versionId, {
    status,
    progress: message,
    ...(pageCount !== undefined ? { pageCount } : {}),
  });
}

/**
 * Parse a file to markdown based on its MIME type.
 * Returns the markdown text and final page count.
 */
async function parseFile(
  filePath: string,
  mimeType: string,
  userId: string,
  onProgress: (msg: string) => Promise<void>,
): Promise<{ markdown: string; pageCount: number }> {
  if (mimeType === "application/pdf") {
    return parsePdf(filePath, userId, onProgress);
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    await onProgress("Parsing DOCX...");
    return parseDocx(filePath);
  }

  if (mimeType === "text/plain" || mimeType === "text/markdown") {
    await onProgress("Reading text file...");
    const buf = await readFile(filePath);
    const text = buf.toString("utf-8");
    const pageCount = Math.max(1, Math.ceil(text.length / 3000));
    // Wrap with page markers
    const markdown = `<page 1>\n${text}`;
    return { markdown, pageCount };
  }

  throw new Error(`Unsupported MIME type: ${mimeType}`);
}

/** Summarize document using LLM (graceful degradation). */
async function summarizeDocument(
  text: string,
  userId: string,
): Promise<{ summary: string; topics: string[]; suggestedQuestions: string[] }> {
  try {
    // Take first ~4000 chars for summary
    const excerpt = text.slice(0, 4000);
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
    // Graceful degradation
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

    // 2. Validate file
    await progress(userId, versionId, "parsing", "Validating file...");

    const validation = await validateFile(version.storageKey, version.mimeType);
    if (!validation.valid) {
      logger.warn({ versionId, error: validation.error }, "Validation failed");
      await updateVersionStatus(userId, versionId, {
        status: "failed",
        error: validation.error,
      });
      return;
    }

    // Store SHA-256
    await updateVersionStatus(userId, versionId, {
      status: "parsing",
      progress: "File validated",
      sha256: validation.sha256,
      pageCount: validation.pageCount || undefined,
    });

    // 3. Parse to markdown
    const { markdown, pageCount } = await parseFile(
      version.storageKey,
      version.mimeType,
      userId,
      async (msg) => progress(userId, versionId, "parsing", msg),
    );

    await progress(userId, versionId, "parsing", `Parsed ${pageCount} pages`, pageCount);
    logger.info({ versionId, pageCount, markdownLen: markdown.length }, "Parsing complete");

    // 4. Chunk using the packages/rag chunker
    await progress(userId, versionId, "indexing", "Chunking text...");

    const textChunks = chunk(markdown);
    logger.info({ versionId, chunkCount: textChunks.length }, "Chunking complete");

    // 5. Generate embeddings (graceful degradation)
    await progress(
      userId,
      versionId,
      "indexing",
      `Embedding ${textChunks.length} chunks...`,
    );

    const chunkTexts = textChunks.map((c) => c.content);
    let embeddings: number[][] = [];
    try {
      embeddings = await embed("document", chunkTexts, { userId });
    } catch {
      logger.warn({ versionId }, "Embedding failed, continuing without vectors");
      embeddings = chunkTexts.map(() => []);
    }

    // 6. Insert chunks
    await progress(userId, versionId, "indexing", "Storing chunks...");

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
      embedding:
        embeddings[i] && embeddings[i].length > 0 ? embeddings[i] : undefined,
    }));

    await insertChunks(userId, chunkRows);

    // 7. Summarize
    await progress(userId, versionId, "indexing", "Generating summary...");

    const summaryResult = await summarizeDocument(markdown, userId);
    await upsertSummary(userId, versionId, summaryResult);

    // 8. Activate version atomically
    // (sets new chunks searchable, points document to new version,
    //  supersedes old version, deletes old chunks)
    await progress(userId, versionId, "indexing", "Activating...");
    await activateVersion(userId, versionId, documentId);

    logger.info(
      { versionId, documentId, chunkCount: textChunks.length, pageCount },
      "Ingestion complete",
    );
  } catch (err) {
    logger.error({ err, versionId }, "Ingestion failed");
    // Extract a short, useful error message (drizzle dumps the full query)
    let errorMsg = "Unknown error";
    if (err instanceof Error) {
      const pgErr = err as Error & { code?: string; detail?: string; severity?: string; cause?: Error };
      // Try to get the actual PG error from .cause or specific fields
      const cause = pgErr.cause?.message ?? pgErr.detail ?? "";
      const code = pgErr.code ?? "";
      errorMsg = cause
        ? `${code} ${cause}`.trim()
        : pgErr.message.length > 300
          ? pgErr.message.slice(0, 300) + "..."
          : pgErr.message;
    }
    await updateVersionStatus(userId, versionId, {
      status: "failed",
      error: errorMsg,
    }).catch(() => {});
  }
}
