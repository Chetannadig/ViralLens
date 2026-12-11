import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const MAX_PAGES = 300;

export interface ValidationResult {
  valid: boolean;
  error?: string;
  sha256: string;
  pageCount: number;
}

/** Check PDF magic bytes (%PDF-) */
function isPdf(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

/** Check DOCX magic bytes (ZIP with PK header) */
function isDocx(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

/**
 * Validate an uploaded file: magic bytes, size, page cap, encrypted PDF check.
 * Returns a structured result so the ingest handler can set a user-readable error.
 */
export async function validateFile(
  filePath: string,
  mimeType: string,
): Promise<ValidationResult> {
  const buf = await readFile(filePath);

  // Size check
  if (buf.length > MAX_FILE_SIZE) {
    return { valid: false, error: "File exceeds the 50 MB limit.", sha256: "", pageCount: 0 };
  }

  // SHA-256
  const sha256 = createHash("sha256").update(buf).digest("hex");

  // Magic byte check
  if (mimeType === "application/pdf") {
    if (!isPdf(buf)) {
      return { valid: false, error: "File does not appear to be a valid PDF.", sha256, pageCount: 0 };
    }

    // Load with pdf-lib to count pages and detect encryption
    let pdfDoc: PDFDocument;
    try {
      pdfDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    } catch {
      return {
        valid: false,
        error: "This PDF could not be opened. It may be corrupted or password-protected.",
        sha256,
        pageCount: 0,
      };
    }

    // pdf-lib loads encrypted PDFs with ignoreEncryption but the flag is on the doc
    if (pdfDoc.isEncrypted) {
      return {
        valid: false,
        error: "This PDF is password-protected. Remove the password and upload it again.",
        sha256,
        pageCount: 0,
      };
    }

    const pageCount = pdfDoc.getPageCount();
    if (pageCount > MAX_PAGES) {
      return {
        valid: false,
        error: `This PDF has ${pageCount} pages, which exceeds the ${MAX_PAGES}-page limit.`,
        sha256,
        pageCount,
      };
    }

    return { valid: true, sha256, pageCount };
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    if (!isDocx(buf)) {
      return { valid: false, error: "File does not appear to be a valid DOCX.", sha256, pageCount: 0 };
    }
    // DOCX doesn't have a reliable page count without rendering; estimate later
    return { valid: true, sha256, pageCount: 0 };
  }

  if (mimeType === "text/plain" || mimeType === "text/markdown") {
    // Estimate pages: ~3000 chars per page
    const pageCount = Math.max(1, Math.ceil(buf.length / 3000));
    if (pageCount > MAX_PAGES) {
      return {
        valid: false,
        error: `File is very large (~${pageCount} pages), exceeding the ${MAX_PAGES}-page limit.`,
        sha256,
        pageCount,
      };
    }
    return { valid: true, sha256, pageCount };
  }

  return {
    valid: false,
    error: `Unsupported file type: ${mimeType}. Supported: PDF, DOCX, TXT, Markdown.`,
    sha256,
    pageCount: 0,
  };
}
