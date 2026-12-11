import { readFile } from "node:fs/promises";
import mammoth from "mammoth";
import TurndownService from "turndown";

/**
 * Parse a DOCX file into Markdown using mammoth (DOCX → HTML) and turndown (HTML → Markdown).
 * Preserves headings and tables. Estimates page count from character length.
 */
export async function parseDocx(
  filePath: string,
): Promise<{ markdown: string; pageCount: number }> {
  const buf = await readFile(filePath);

  // mammoth converts DOCX to HTML, keeping headings and table structure
  const result = await mammoth.convertToHtml({ buffer: buf });

  if (result.messages.length > 0) {
    for (const msg of result.messages) {
      console.warn(`[parse-docx] mammoth: ${msg.type}: ${msg.message}`);
    }
  }

  // turndown converts HTML to Markdown
  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
  });

  // Keep tables — turndown strips them by default, so add a rule
  turndown.addRule("table", {
    filter: "table",
    replacement(_content, node) {
      return htmlTableToMarkdown(node);
    },
  });

  const markdown = turndown.turndown(result.value);

  // Estimate page count: ~3000 chars per page
  const pageCount = Math.max(1, Math.ceil(markdown.length / 3000));

  // Add a page marker at the top
  return {
    markdown: `<page 1>\n${markdown}`,
    pageCount,
  };
}

/**
 * Convert an HTML table element to a GitHub-style Markdown table.
 * turndown passes a DOM-like node tree (not actual browser DOM).
 */
function htmlTableToMarkdown(table: unknown): string {
  const rows: string[][] = [];

  const el = table as {
    childNodes: Array<{ nodeName: string; childNodes: Array<unknown> }>;
  };

  function extractRows(parent: { childNodes: Array<unknown> }) {
    for (const child of parent.childNodes) {
      const node = child as { nodeName: string; childNodes: Array<unknown>; textContent?: string };
      if (node.nodeName === "TR") {
        const cells: string[] = [];
        for (const cell of node.childNodes) {
          const c = cell as { nodeName: string; textContent?: string };
          if (c.nodeName === "TD" || c.nodeName === "TH") {
            cells.push((c.textContent ?? "").trim().replace(/\|/g, "\\|"));
          }
        }
        if (cells.length > 0) rows.push(cells);
      } else if (node.childNodes) {
        extractRows(node);
      }
    }
  }

  extractRows(el);

  if (rows.length === 0) return "";

  // Normalize column count
  const colCount = Math.max(...rows.map((r) => r.length));
  const normalized = rows.map((r) => {
    while (r.length < colCount) r.push("");
    return r;
  });

  // Build markdown table
  const lines: string[] = [];
  const header = normalized[0]!;
  lines.push(`| ${header.join(" | ")} |`);
  lines.push(`| ${header.map(() => "---").join(" | ")} |`);
  for (let i = 1; i < normalized.length; i++) {
    lines.push(`| ${normalized[i]!.join(" | ")} |`);
  }

  return "\n\n" + lines.join("\n") + "\n\n";
}
