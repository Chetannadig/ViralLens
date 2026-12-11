import { describe, it, expect } from "vitest";
import { chunk } from "./chunker.js";

describe("chunker", () => {
  it("produces at least one chunk from plain text", () => {
    const result = chunk("Hello world. This is a test document.");
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]!.kind).toBe("text");
    expect(result[0]!.content).toContain("Hello world");
  });

  it("tracks section_path from headings", () => {
    const md = `# Introduction

Some intro text here.

## Background

Background details here.

### History

Historical context here.`;

    const result = chunk(md);
    expect(result.length).toBeGreaterThanOrEqual(1);

    const historyChunk = result.find((c) =>
      c.sectionPath.includes("History"),
    );
    expect(historyChunk).toBeDefined();
    expect(historyChunk!.sectionPath).toContain("Background");
    expect(historyChunk!.sectionPath).toContain("History");
  });

  it("detects table chunks", () => {
    const md = `# Data

| Name | Value |
|------|-------|
| A    | 1     |
| B    | 2     |
| C    | 3     |`;

    const result = chunk(md);
    const tableChunk = result.find((c) => c.kind === "table");
    expect(tableChunk).toBeDefined();
    expect(tableChunk!.content).toContain("|");
  });

  it("tracks page numbers from <page N> markers", () => {
    const md = `<page 1>
First page content.

<page 2>
Second page content.

<page 3>
Third page content.`;

    const result = chunk(md);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]!.pageStart).toBe(1);
  });

  it('tracks page numbers from <page n="N"> markers (LLM format)', () => {
    const md = `<page n="1">
First page content about metals.

<page n="2">
Second page about chemical properties.

<page n="3">
Third page about ionic compounds.`;

    const result = chunk(md);
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0]!.pageStart).toBe(1);
    // Content should NOT include page markers
    expect(result[0]!.content).not.toContain('<page n="1">');
    // Later chunks should have correct page numbers
    const lastChunk = result[result.length - 1]!;
    expect(lastChunk.pageEnd).toBeGreaterThanOrEqual(2);
  });

  it("splits large text into multiple chunks", () => {
    // Generate text that exceeds the target token count
    const paragraph = "This is a test sentence with enough words to count. ".repeat(
      100,
    );
    const result = chunk(paragraph);
    expect(result.length).toBeGreaterThan(1);
    // All chunks should be under the max token limit
    for (const c of result) {
      expect(c.tokenCount).toBeLessThanOrEqual(900); // some slack
    }
  });

  it("splits large tables into row groups with headers", () => {
    const header = "| Col1 | Col2 | Col3 | Col4 | Col5 |";
    const sep = "|------|------|------|------|------|";
    // Generate many rows
    const rows = Array.from(
      { length: 100 },
      (_, i) => `| Row${i} | Val${i} | Data${i} | More${i} | Extra${i} |`,
    );
    const md = [header, sep, ...rows].join("\n");

    const result = chunk(md);
    expect(result.length).toBeGreaterThan(1);
    // Each chunk should repeat the header
    for (const c of result) {
      expect(c.kind).toBe("table");
      expect(c.content).toContain("Col1");
    }
    // Should have row range annotations
    const hasRangeAnnotation = result.some((c) =>
      /\(rows \d+ to \d+ of \d+\)/.test(c.content),
    );
    expect(hasRangeAnnotation).toBe(true);
  });

  it("returns empty array for empty input", () => {
    const result = chunk("");
    expect(result).toEqual([]);
  });
});
