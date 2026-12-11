import { describe, it, expect } from "vitest";
import { verifyCitations } from "./verifier.js";

describe("verifyCitations", () => {
  const activeVersions = new Set(["v1", "v2"]);

  it("keeps sentences with citations", () => {
    const answer = "The salary is $100,000 [1]. Benefits include healthcare [2].";
    const citations = [
      { index: 1, versionId: "v1", citedText: "The annual salary is $100,000." },
      { index: 2, versionId: "v2", citedText: "Benefits include healthcare coverage." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.state).toBe("answered");
    expect(result.answer).toContain("$100,000");
    expect(result.removals).toHaveLength(0);
  });

  it("removes factual sentences without citations", () => {
    const answer = "The salary is $100,000. Benefits are great.";
    const result = verifyCitations(answer, [], activeVersions);
    expect(result.state).toBe("not_found");
    expect(result.removals.length).toBeGreaterThan(0);
    expect(result.removals[0]!.reason).toBe("no_citation");
  });

  it("removes sentences citing inactive versions", () => {
    const answer = "The policy states X [1].";
    const citations = [
      { index: 1, versionId: "v-old", citedText: "The policy states X." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.state).toBe("not_found");
    expect(result.removals[0]!.reason).toBe("inactive_version");
  });

  it("removes sentences where numbers don't match source", () => {
    const answer = "The revenue was $500 million [1].";
    const citations = [
      { index: 1, versionId: "v1", citedText: "The revenue was $400 million." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.removals.length).toBeGreaterThan(0);
    expect(result.removals[0]!.reason).toBe("number_not_in_source");
  });

  it("preserves non-factual sentences (meta-statements)", () => {
    const answer = "I couldn't find information about vacation policy.";
    const result = verifyCitations(answer, [], activeVersions);
    expect(result.answer).toContain("couldn't find");
  });

  it("preserves answer_state tags don't count as facts", () => {
    const answer = "The rate is 5% [1].\n<answer_state>answered</answer_state>";
    const citations = [
      { index: 1, versionId: "v1", citedText: "The interest rate is 5% per year." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.state).toBe("answered");
  });

  it("returns partial when some sentences are removed", () => {
    const answer = "The salary is $100,000 [1]. The bonus is $50,000.";
    const citations = [
      { index: 1, versionId: "v1", citedText: "The annual salary is $100,000." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.state).toBe("partial");
    expect(result.answer).toContain("$100,000");
    expect(result.answer).not.toContain("$50,000");
  });

  it("tracks used citation indices", () => {
    const answer = "Point A [1]. Point B [3]. Point C [1].";
    const citations = [
      { index: 1, versionId: "v1", citedText: "Point A details here. Point C details." },
      { index: 2, versionId: "v1", citedText: "Unused citation." },
      { index: 3, versionId: "v2", citedText: "Point B details here." },
    ];
    const result = verifyCitations(answer, citations, activeVersions);
    expect(result.usedCitationIndices).toContain(1);
    expect(result.usedCitationIndices).toContain(3);
    expect(result.usedCitationIndices).not.toContain(2);
  });
});
