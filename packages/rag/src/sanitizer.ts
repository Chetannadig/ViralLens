/**
 * Markdown sanitizer.
 *
 * Strips images, raw HTML, external links per CLAUDE.md invariant 6:
 *   "The chat renderer allows no images, no raw HTML and no external links."
 *
 * Allows only internal formatting: bold, italic, code, headings,
 * lists, tables, blockquotes, and citation markers like [1].
 */

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Sanitize markdown by removing disallowed elements.
 *
 * What is stripped:
 * - Images: `![alt](url)` and `![alt][ref]`
 * - Raw HTML tags (any `<tag>` or `</tag>` or `<tag />` except answer_state)
 * - External links: `[text](http...)` -- the link text is preserved
 * - Reference-style links: `[text][ref]` where ref resolves to external URL
 * - Link reference definitions: `[ref]: http...`
 * - Data URIs and javascript: URIs
 *
 * What is preserved:
 * - Bold (**text** or __text__)
 * - Italic (*text* or _text_)
 * - Inline code (`code`) and code blocks (``` ... ```)
 * - Headings (# ... ######)
 * - Lists (- item, * item, 1. item)
 * - Tables (| col | col |)
 * - Blockquotes (> text)
 * - Citation markers [1], [2], etc.
 * - Horizontal rules (---, ***, ___)
 */
export function sanitizeMarkdown(md: string): string {
  let result = md;

  // --- Strip images ---
  // ![alt text](url) or ![alt text](url "title")
  result = result.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  // ![alt text][ref]
  result = result.replace(/!\[[^\]]*\]\[[^\]]*\]/g, "");

  // --- Strip link reference definitions for external URLs ---
  // [ref]: http://...
  result = result.replace(
    /^\s*\[[^\]]+\]:\s*(?:https?:\/\/|data:|javascript:)\S+.*$/gm,
    "",
  );

  // --- Convert external links to plain text ---
  // [text](http://...) or [text](https://...) -> text
  // Also strip data: and javascript: URIs
  result = result.replace(
    /\[([^\]]*)\]\((?:https?:\/\/|data:|javascript:)[^)]*\)/g,
    "$1",
  );

  // --- Strip any remaining HTML tags ---
  // Match opening tags, closing tags, self-closing tags, and HTML comments.
  // Preserve answer_state tags (they are structural, not rendered HTML).
  result = result.replace(/<!--[\s\S]*?-->/g, ""); // HTML comments
  result = result.replace(/<(?!\/?answer_state)[a-zA-Z][^>]*\/?>/g, ""); // Opening / self-closing
  result = result.replace(/<\/(?!answer_state)[a-zA-Z][^>]*>/g, ""); // Closing

  // --- Strip bare URLs that are not inside code blocks ---
  // Replace standalone URLs on their own line
  result = result.replace(/^https?:\/\/\S+$/gm, "");
  // Replace inline bare URLs (but not inside backticks)
  result = replaceOutsideCode(result, /(?<![(`])https?:\/\/\S+/g, "");

  // --- Clean up excess blank lines from removals ---
  result = result.replace(/\n{3,}/g, "\n\n");
  result = result.trim();

  return result;
}

// ---------------------------------------------------------------------------
// Helper: replace matches only when they are outside code spans/blocks
// ---------------------------------------------------------------------------

function replaceOutsideCode(
  text: string,
  pattern: RegExp,
  replacement: string,
): string {
  // Split by code fences and inline code to avoid modifying code content
  const parts: string[] = [];
  let remaining = text;
  // Match code blocks (```) and inline code (`)
  const codePattern = /(```[\s\S]*?```|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codePattern.exec(remaining)) !== null) {
    // Process text before this code block
    const before = remaining.slice(lastIndex, match.index);
    parts.push(before.replace(pattern, replacement));
    // Keep code block as-is
    parts.push(match[0]);
    lastIndex = match.index + match[0].length;
  }

  // Process remaining text after last code block
  const tail = remaining.slice(lastIndex);
  parts.push(tail.replace(pattern, replacement));

  return parts.join("");
}
