import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { generate } from "@docchat/llm";
import { TRANSCRIBE_PAGES_V1 } from "@docchat/prompts";
import type { ContentBlock } from "@docchat/llm";

const SLICE_SIZE = 10; // pages per LLM call
const CONCURRENCY = 4; // parallel slices

export type ProgressCallback = (message: string) => Promise<void>;

interface PdfSlice {
  startPage: number; // 1-indexed
  endPage: number;   // 1-indexed, inclusive
  base64: string;
}

/**
 * Split a PDF into slices of SLICE_SIZE pages each, returning base64-encoded sub-PDFs.
 */
async function slicePdf(buf: Buffer): Promise<{ slices: PdfSlice[]; totalPages: number }> {
  const srcDoc = await PDFDocument.load(buf);
  const totalPages = srcDoc.getPageCount();
  const slices: PdfSlice[] = [];

  for (let start = 0; start < totalPages; start += SLICE_SIZE) {
    const end = Math.min(start + SLICE_SIZE, totalPages);
    const pageIndices = Array.from({ length: end - start }, (_, i) => start + i);

    const sliceDoc = await PDFDocument.create();
    const copiedPages = await sliceDoc.copyPages(srcDoc, pageIndices);
    for (const page of copiedPages) {
      sliceDoc.addPage(page);
    }

    const sliceBytes = await sliceDoc.save();
    const base64 = Buffer.from(sliceBytes).toString("base64");

    slices.push({
      startPage: start + 1,
      endPage: end,
      base64,
    });
  }

  return { slices, totalPages };
}

/**
 * Transcribe one PDF slice via the LLM gateway.
 * Returns markdown with <page N> markers.
 */
async function transcribeSlice(
  slice: PdfSlice,
  userId: string,
): Promise<string> {
  const content: ContentBlock[] = [
    {
      type: "document",
      source: {
        type: "base64",
        mediaType: "application/pdf",
        data: slice.base64,
      },
    },
    {
      type: "text",
      text: `Transcribe pages ${slice.startPage} to ${slice.endPage}. Use <page n="N"> markers with the actual page numbers.`,
    },
  ];

  const result = await generate(
    "transcribe_pages",
    {
      system: TRANSCRIBE_PAGES_V1,
      messages: [{ role: "user", content }],
      maxTokens: 4096,
      temperature: 0,
    },
    { userId },
  );

  return result.text;
}

/**
 * Run promises in batches of `concurrency`.
 */
async function runInBatches<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number,
): Promise<T[]> {
  const results: T[] = [];
  for (let i = 0; i < tasks.length; i += concurrency) {
    const batch = tasks.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map((fn) => fn()));
    results.push(...batchResults);
  }
  return results;
}

/**
 * Parse a PDF file into markdown using pdf-lib slicing + LLM transcription.
 * Reports progress via the callback. Falls back to basic extraction if LLM fails.
 */
export async function parsePdf(
  filePath: string,
  userId: string,
  onProgress?: ProgressCallback,
): Promise<{ markdown: string; pageCount: number }> {
  const buf = await readFile(filePath);
  const { slices, totalPages } = await slicePdf(buf);

  await onProgress?.(`Parsing ${totalPages} pages...`);

  // Try LLM transcription
  const hasApiKey = !!process.env["ANTHROPIC_API_KEY"];
  if (!hasApiKey) {
    await onProgress?.("No API key — using basic text extraction");
    return basicExtraction(buf, totalPages);
  }

  const transcriptionTasks = slices.map((slice, idx) => async () => {
    await onProgress?.(
      `Reading pages ${slice.startPage}-${slice.endPage} of ${totalPages}`,
    );
    try {
      return await transcribeSlice(slice, userId);
    } catch (err) {
      // Log but don't fail the whole pipeline — return a placeholder for this slice
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.warn(
        `[parse-pdf] Slice ${idx + 1} (pages ${slice.startPage}-${slice.endPage}) failed: ${msg}`,
      );
      return generateFallbackForSlice(slice);
    }
  });

  const sliceResults = await runInBatches(transcriptionTasks, CONCURRENCY);
  const markdown = sliceResults.join("\n\n");

  await onProgress?.(`Parsed all ${totalPages} pages`);
  return { markdown, pageCount: totalPages };
}

/** Minimal fallback: produce page markers with a note that transcription failed. */
function generateFallbackForSlice(slice: PdfSlice): string {
  const lines: string[] = [];
  for (let p = slice.startPage; p <= slice.endPage; p++) {
    lines.push(`<page ${p}>`);
    lines.push(`[Page ${p}: transcription unavailable]`);
  }
  return lines.join("\n");
}

/**
 * Basic text extraction from a PDF buffer — strips non-printable chars.
 * This is a last resort when no API key is available.
 */
function basicExtraction(
  buf: Buffer,
  pageCount: number,
): { markdown: string; pageCount: number } {
  // Try to find text content between stream/endstream markers
  const text = buf.toString("latin1");
  const textParts: string[] = [];
  let pos = 0;

  // Extract text between BT/ET markers (PDF text objects)
  const btRegex = /BT\s([\s\S]*?)ET/g;
  let match: RegExpExecArray | null;
  while ((match = btRegex.exec(text)) !== null) {
    // Extract strings in parentheses (PDF string objects)
    const inner = match[1] ?? "";
    const strRegex = /\(([^)]*)\)/g;
    let strMatch: RegExpExecArray | null;
    while ((strMatch = strRegex.exec(inner)) !== null) {
      const decoded = (strMatch[1] ?? "").replace(/[^\x20-\x7E\n\r\t]/g, "");
      if (decoded.trim()) textParts.push(decoded);
    }
  }

  if (textParts.length === 0) {
    // Absolute fallback: strip binary
    const stripped = buf
      .toString("utf-8")
      .replace(/[^\x20-\x7E\n\r\t]/g, " ")
      .replace(/ {2,}/g, " ")
      .trim();
    if (stripped.length > 50) {
      return {
        markdown: `<page 1>\n${stripped.slice(0, 50000)}`,
        pageCount,
      };
    }
    return {
      markdown: `<page 1>\n[PDF content requires Anthropic API key for extraction. Set ANTHROPIC_API_KEY in .env.]`,
      pageCount: 1,
    };
  }

  // Split into rough pages
  const charsPerPage = Math.ceil(textParts.join(" ").length / pageCount);
  let combined = textParts.join(" ");
  const pages: string[] = [];
  for (let p = 1; p <= pageCount; p++) {
    const pageText = combined.slice(0, charsPerPage);
    combined = combined.slice(charsPerPage);
    pages.push(`<page ${p}>\n${pageText}`);
  }

  return { markdown: pages.join("\n\n"), pageCount };
}
