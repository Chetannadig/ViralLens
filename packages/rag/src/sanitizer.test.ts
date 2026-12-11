import { describe, it, expect } from "vitest";
import { sanitizeMarkdown } from "./sanitizer.js";

describe("sanitizeMarkdown", () => {
  it("strips images", () => {
    const md = "Before ![alt](http://evil.com/img.png) after";
    expect(sanitizeMarkdown(md)).toBe("Before  after");
  });

  it("strips reference-style images", () => {
    const md = "Before ![alt][ref] after";
    expect(sanitizeMarkdown(md)).toBe("Before  after");
  });

  it("strips external links but keeps text", () => {
    const md = "Click [here](https://evil.com) for more";
    expect(sanitizeMarkdown(md)).toBe("Click here for more");
  });

  it("strips HTML tags", () => {
    const md = "Hello <script>alert('xss')</script> world";
    expect(sanitizeMarkdown(md)).toBe("Hello alert('xss') world");
  });

  it("strips HTML comments", () => {
    const md = "Before <!-- comment --> after";
    expect(sanitizeMarkdown(md)).toBe("Before  after");
  });

  it("strips bare URLs", () => {
    const md = "Visit https://evil.com for details";
    expect(sanitizeMarkdown(md)).toBe("Visit  for details");
  });

  it("preserves bold and italic", () => {
    const md = "This is **bold** and *italic* text";
    expect(sanitizeMarkdown(md)).toBe("This is **bold** and *italic* text");
  });

  it("preserves inline code with URLs", () => {
    const md = "Use `https://api.example.com/v1` endpoint";
    const result = sanitizeMarkdown(md);
    expect(result).toContain("`https://api.example.com/v1`");
  });

  it("preserves inline code", () => {
    const md = "Use `https://api.example.com` as the URL";
    const result = sanitizeMarkdown(md);
    expect(result).toContain("`https://api.example.com`");
  });

  it("preserves tables", () => {
    const md = "| A | B |\n|---|---|\n| 1 | 2 |";
    expect(sanitizeMarkdown(md)).toBe(md);
  });

  it("preserves headings", () => {
    const md = "# Title\n## Subtitle";
    expect(sanitizeMarkdown(md)).toBe(md);
  });

  it("preserves answer_state tags", () => {
    const md = "Answer text\n<answer_state>answered</answer_state>";
    expect(sanitizeMarkdown(md)).toContain("<answer_state>answered</answer_state>");
  });

  it("strips data: URIs in links", () => {
    const md = "[click](data:text/plain,hello)";
    const result = sanitizeMarkdown(md);
    expect(result).toContain("click");
    expect(result).not.toContain("data:");
  });

  it("strips javascript: URIs in links", () => {
    const md = "[click](javascript:void(0))";
    const result = sanitizeMarkdown(md);
    expect(result).toContain("click");
    expect(result).not.toContain("javascript:");
  });

  it("strips link reference definitions", () => {
    const md = "Some text\n[ref]: https://evil.com\nMore text";
    const result = sanitizeMarkdown(md);
    expect(result).not.toContain("evil.com");
    expect(result).toContain("Some text");
    expect(result).toContain("More text");
  });
});
