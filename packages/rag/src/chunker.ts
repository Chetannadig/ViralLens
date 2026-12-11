/**
 * Structure-based markdown chunker.
 *
 * Splits markdown on headings, keeping section_path context.
 * Packs paragraphs to ~500 tokens (800 max) with ~10% overlap.
 * Tables under 800 tokens stay as one chunk; larger tables split into row groups.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChunkResult {
  content: string;
  pageStart: number;
  pageEnd: number;
  sectionPath: string;
  kind: "text" | "table";
  tokenCount: number;
}

// ---------------------------------------------------------------------------
// Token estimation: words / 0.75 ≈ tokens
// ---------------------------------------------------------------------------

function estimateTokens(text: string): number {
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return Math.ceil(wordCount / 0.75);
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TARGET_TOKENS = 500;
const MAX_TOKENS = 800;
const OVERLAP_FRACTION = 0.1;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parse `<page N>` or `<page n="N">` markers from markdown and track current page. */
function parsePageNumber(line: string): number | null {
  const match = /^<page\s+(?:n=")?(\d+)"?\s*\/?>$/i.exec(line.trim());
  return match?.[1] != null ? parseInt(match[1], 10) : null;
}

/** Extract heading level and text. Returns null for non-headings. */
function parseHeading(line: string): { level: number; text: string } | null {
  const match = /^(#{1,6})\s+(.+)$/.exec(line);
  if (!match?.[1] || !match[2]) return null;
  return { level: match[1].length, text: match[2].trim() };
}

/** Detect if a block of lines forms a markdown table. */
function isTableBlock(lines: string[]): boolean {
  if (lines.length < 2) return false;
  // A table needs at least a header row and a separator row
  const hasHeaderSep = lines.some((l) => /^\|?[\s-:|]+\|[\s-:|]+\|?$/.test(l.trim()));
  const hasPipes = lines.filter((l) => l.includes("|")).length >= 2;
  return hasHeaderSep && hasPipes;
}

/** Build section path from heading stack, e.g. "4 Termination > 4.2 Notice period". */
function buildSectionPath(headingStack: Array<{ level: number; text: string }>): string {
  return headingStack.map((h) => h.text).join(" > ");
}

// ---------------------------------------------------------------------------
// Structural block parser
// ---------------------------------------------------------------------------

interface RawBlock {
  lines: string[];
  kind: "text" | "table";
  pageStart: number;
  pageEnd: number;
  sectionPath: string;
}

/**
 * Split markdown into structural blocks by heading boundaries and table detection.
 */
function splitIntoBlocks(markdown: string): RawBlock[] {
  const allLines = markdown.split("\n");
  const blocks: RawBlock[] = [];
  const headingStack: Array<{ level: number; text: string }> = [];

  let currentPage = 1;
  let currentLines: string[] = [];
  let blockPageStart = 1;
  let blockPageEnd = 1;
  let inTable = false;
  let tableLines: string[] = [];
  let tablePageStart = 1;
  let tablePageEnd = 1;

  function flushTextLines(): void {
    if (currentLines.length === 0) return;
    const content = currentLines.join("\n").trim();
    if (content.length > 0) {
      blocks.push({
        lines: [...currentLines],
        kind: "text",
        pageStart: blockPageStart,
        pageEnd: blockPageEnd,
        sectionPath: buildSectionPath(headingStack),
      });
    }
    currentLines = [];
    blockPageStart = currentPage;
    blockPageEnd = currentPage;
  }

  function flushTableLines(): void {
    if (tableLines.length === 0) return;
    const content = tableLines.join("\n").trim();
    if (content.length > 0) {
      blocks.push({
        lines: [...tableLines],
        kind: "table",
        pageStart: tablePageStart,
        pageEnd: tablePageEnd,
        sectionPath: buildSectionPath(headingStack),
      });
    }
    tableLines = [];
    inTable = false;
  }

  for (const line of allLines) {
    // Check for page markers
    const pageNum = parsePageNumber(line);
    if (pageNum !== null) {
      currentPage = pageNum;
      blockPageEnd = currentPage;
      if (inTable) tablePageEnd = currentPage;
      continue;
    }

    // Check for heading
    const heading = parseHeading(line);
    if (heading) {
      // Flush any accumulated content
      if (inTable) {
        flushTableLines();
      }
      flushTextLines();

      // Update heading stack: pop headings at same or deeper level
      while (
        headingStack.length > 0 &&
        headingStack[headingStack.length - 1]!.level >= heading.level
      ) {
        headingStack.pop();
      }
      headingStack.push(heading);

      blockPageStart = currentPage;
      blockPageEnd = currentPage;
      continue;
    }

    // Detect table boundaries
    const trimmed = line.trim();
    const looksLikeTableRow = trimmed.startsWith("|") || /^\S.*\|.*\S/.test(trimmed);
    const isSeparatorRow = /^\|?[\s-:|]+\|[\s-:|]+\|?$/.test(trimmed);

    if (inTable) {
      if (looksLikeTableRow || isSeparatorRow || trimmed === "") {
        if (trimmed === "") {
          // Empty line might end a table
          flushTableLines();
        } else {
          tableLines.push(line);
          tablePageEnd = currentPage;
        }
      } else {
        // Non-table line ends the table
        flushTableLines();
        currentLines.push(line);
        blockPageStart = blockPageStart || currentPage;
        blockPageEnd = currentPage;
      }
    } else if (looksLikeTableRow || isSeparatorRow) {
      // Start of a table
      flushTextLines();
      inTable = true;
      tableLines = [line];
      tablePageStart = currentPage;
      tablePageEnd = currentPage;
    } else {
      currentLines.push(line);
      blockPageEnd = currentPage;
    }
  }

  // Flush remaining
  if (inTable) flushTableLines();
  flushTextLines();

  return blocks;
}

// ---------------------------------------------------------------------------
// Text packing with overlap
// ---------------------------------------------------------------------------

/**
 * Pack text paragraphs into chunks of ~TARGET_TOKENS, up to MAX_TOKENS,
 * with ~10% overlap between consecutive chunks.
 */
function packTextBlocks(block: RawBlock): ChunkResult[] {
  const content = block.lines.join("\n").trim();
  if (content.length === 0) return [];

  const totalTokens = estimateTokens(content);
  if (totalTokens <= MAX_TOKENS) {
    return [
      {
        content,
        pageStart: block.pageStart,
        pageEnd: block.pageEnd,
        sectionPath: block.sectionPath,
        kind: "text",
        tokenCount: totalTokens,
      },
    ];
  }

  // Split into paragraphs (double-newline or single-newline boundaries)
  const paragraphs = content.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const results: ChunkResult[] = [];
  let currentParts: string[] = [];
  let currentTokens = 0;

  for (const para of paragraphs) {
    const paraTokens = estimateTokens(para);

    // If a single paragraph exceeds MAX_TOKENS, split by sentences
    if (paraTokens > MAX_TOKENS) {
      // Flush accumulated
      if (currentParts.length > 0) {
        const chunkContent = currentParts.join("\n\n");
        results.push({
          content: chunkContent,
          pageStart: block.pageStart,
          pageEnd: block.pageEnd,
          sectionPath: block.sectionPath,
          kind: "text",
          tokenCount: estimateTokens(chunkContent),
        });
        currentParts = [];
        currentTokens = 0;
      }

      // Split long paragraph by sentences
      const sentences = para.split(/(?<=[.!?])\s+/);
      let sentenceBuf: string[] = [];
      let sentenceTokens = 0;

      for (const sentence of sentences) {
        const sTokens = estimateTokens(sentence);
        if (sentenceTokens + sTokens > MAX_TOKENS && sentenceBuf.length > 0) {
          const chunkContent = sentenceBuf.join(" ");
          results.push({
            content: chunkContent,
            pageStart: block.pageStart,
            pageEnd: block.pageEnd,
            sectionPath: block.sectionPath,
            kind: "text",
            tokenCount: estimateTokens(chunkContent),
          });

          // Overlap: keep last ~10% of tokens
          const overlapTarget = Math.ceil(sentenceTokens * OVERLAP_FRACTION);
          sentenceBuf = [];
          sentenceTokens = 0;
          // Walk backwards to get overlap
          const allSentences = chunkContent.split(/(?<=[.!?])\s+/);
          for (let i = allSentences.length - 1; i >= 0; i--) {
            const s = allSentences[i]!;
            const st = estimateTokens(s);
            if (sentenceTokens + st > overlapTarget) break;
            sentenceBuf.unshift(s);
            sentenceTokens += st;
          }
        }
        sentenceBuf.push(sentence);
        sentenceTokens += sTokens;
      }

      if (sentenceBuf.length > 0) {
        const chunkContent = sentenceBuf.join(" ");
        results.push({
          content: chunkContent,
          pageStart: block.pageStart,
          pageEnd: block.pageEnd,
          sectionPath: block.sectionPath,
          kind: "text",
          tokenCount: estimateTokens(chunkContent),
        });
      }
      continue;
    }

    if (currentTokens + paraTokens > TARGET_TOKENS && currentParts.length > 0) {
      // Check if adding pushes past MAX
      if (currentTokens + paraTokens > MAX_TOKENS) {
        // Emit current chunk
        const chunkContent = currentParts.join("\n\n");
        results.push({
          content: chunkContent,
          pageStart: block.pageStart,
          pageEnd: block.pageEnd,
          sectionPath: block.sectionPath,
          kind: "text",
          tokenCount: estimateTokens(chunkContent),
        });

        // Build overlap from tail of current chunk
        const overlapTarget = Math.ceil(currentTokens * OVERLAP_FRACTION);
        currentParts = [];
        currentTokens = 0;
        const prevContent = chunkContent;
        const prevParas = prevContent.split(/\n{2,}/);
        for (let i = prevParas.length - 1; i >= 0; i--) {
          const pp = prevParas[i]!;
          const pt = estimateTokens(pp);
          if (currentTokens + pt > overlapTarget) break;
          currentParts.unshift(pp);
          currentTokens += pt;
        }

        currentParts.push(para);
        currentTokens += paraTokens;
      } else {
        // Still within MAX, add it
        currentParts.push(para);
        currentTokens += paraTokens;
      }
    } else {
      currentParts.push(para);
      currentTokens += paraTokens;
    }
  }

  // Flush remaining
  if (currentParts.length > 0) {
    const chunkContent = currentParts.join("\n\n");
    results.push({
      content: chunkContent,
      pageStart: block.pageStart,
      pageEnd: block.pageEnd,
      sectionPath: block.sectionPath,
      kind: "text",
      tokenCount: estimateTokens(chunkContent),
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Table chunking
// ---------------------------------------------------------------------------

/**
 * Parse a table block into header rows and data rows.
 */
function parseTableRows(lines: string[]): {
  headerRow: string;
  separatorRow: string;
  dataRows: string[];
  captionLines: string[];
} {
  const captionLines: string[] = [];
  let headerRow = "";
  let separatorRow = "";
  const dataRows: string[] = [];
  let foundSeparator = false;
  let headerIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!foundSeparator && /^\|?[\s-:|]+\|[\s-:|]+\|?$/.test(line)) {
      foundSeparator = true;
      separatorRow = line;
      // The line before this is the header row
      if (i > 0) {
        headerIndex = i - 1;
        headerRow = lines[i - 1]!.trim();
        // Everything before the header row is caption
        for (let j = 0; j < i - 1; j++) {
          captionLines.push(lines[j]!);
        }
      }
    } else if (foundSeparator) {
      if (line.length > 0) {
        dataRows.push(line);
      }
    } else if (headerIndex === -1 && !foundSeparator) {
      // Hasn't found separator yet; these might be caption or header
      // Will be resolved when we find the separator
    }
  }

  // If no separator found, treat everything as a single text block
  if (!foundSeparator) {
    return {
      headerRow: "",
      separatorRow: "",
      dataRows: [],
      captionLines: lines.map((l) => l),
    };
  }

  return { headerRow, separatorRow, dataRows, captionLines };
}

/**
 * Chunk a table block. Tables under 800 tokens are kept whole.
 * Larger tables are split into row groups, each repeating the header.
 */
function chunkTable(block: RawBlock): ChunkResult[] {
  const content = block.lines.join("\n").trim();
  const totalTokens = estimateTokens(content);

  if (totalTokens <= MAX_TOKENS) {
    return [
      {
        content,
        pageStart: block.pageStart,
        pageEnd: block.pageEnd,
        sectionPath: block.sectionPath,
        kind: "table",
        tokenCount: totalTokens,
      },
    ];
  }

  // Parse table structure
  const { headerRow, separatorRow, dataRows, captionLines } = parseTableRows(
    block.lines,
  );

  // If we couldn't parse the table structure, treat as text
  if (!headerRow || !separatorRow || dataRows.length === 0) {
    return packTextBlocks({ ...block, kind: "text" });
  }

  const caption = captionLines.join("\n").trim();
  const headerBlock = [
    ...(caption ? [caption] : []),
    headerRow,
    separatorRow,
  ].join("\n");
  const headerTokens = estimateTokens(headerBlock);
  const totalRows = dataRows.length;

  // Calculate how many rows fit per chunk
  const availableTokens = MAX_TOKENS - headerTokens - 10; // 10 tokens for "(rows X to Y of Z)"
  if (availableTokens <= 0) {
    // Header alone is too large; just split as text
    return packTextBlocks({ ...block, kind: "text" });
  }

  // Estimate average tokens per row
  const avgRowTokens = Math.max(
    1,
    Math.ceil(
      dataRows.reduce((sum, r) => sum + estimateTokens(r), 0) / dataRows.length,
    ),
  );
  const rowsPerChunk = Math.max(1, Math.floor(availableTokens / avgRowTokens));

  const results: ChunkResult[] = [];
  for (let i = 0; i < totalRows; i += rowsPerChunk) {
    const end = Math.min(i + rowsPerChunk, totalRows);
    const rowSlice = dataRows.slice(i, end);
    const rangeLabel = `(rows ${i + 1} to ${end} of ${totalRows})`;
    const chunkContent = [headerBlock, ...rowSlice, "", rangeLabel].join("\n");
    const tokenCount = estimateTokens(chunkContent);

    results.push({
      content: chunkContent,
      pageStart: block.pageStart,
      pageEnd: block.pageEnd,
      sectionPath: block.sectionPath,
      kind: "table",
      tokenCount,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Chunk markdown into retrieval-sized pieces.
 *
 * - Splits on headings, keeping section_path
 * - Packs paragraphs to ~500 tokens, 800 max, with ~10% overlap
 * - Tables under 800 tokens stay as one chunk
 * - Larger tables are split into row groups, repeating header + range annotation
 */
export function chunk(markdown: string): ChunkResult[] {
  const blocks = splitIntoBlocks(markdown);
  const results: ChunkResult[] = [];

  for (const block of blocks) {
    if (block.kind === "table") {
      results.push(...chunkTable(block));
    } else {
      results.push(...packTextBlocks(block));
    }
  }

  return results;
}
