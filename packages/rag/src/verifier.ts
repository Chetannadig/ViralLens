/**
 * Citation verifier.
 *
 * Checks that the generated answer is properly supported:
 * - Every factual sentence has at least one citation
 * - Every number in the answer appears in its cited text
 * - Every cited version is still active
 * - If verification removes everything, state becomes "not_found"
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Citation {
  /** Index into the citations array, used to match [1], [2] etc. */
  index: number;
  /** The version ID of the source document version. */
  versionId: string;
  /** The quoted text from the source chunk. */
  citedText: string;
}

export type AnswerState = "answered" | "partial" | "not_found";

export interface VerificationResult {
  /** The cleaned answer after removing unsupported sentences. */
  answer: string;
  /** The final answer state. */
  state: AnswerState;
  /** Indices of citations that were actually used in the surviving text. */
  usedCitationIndices: number[];
  /** Sentences removed with reasons. */
  removals: Array<{ sentence: string; reason: string }>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Split text into sentences, keeping citation markers attached. */
function splitSentences(text: string): string[] {
  // Split on sentence-ending punctuation followed by space or end-of-string.
  // Keep the punctuation with the sentence.
  const raw = text.split(/(?<=[.!?])\s+/);
  return raw.filter((s) => s.trim().length > 0);
}

/**
 * Extract citation indices referenced in a sentence, e.g. [1], [2].
 * Supports both [N] and [[N]] styles.
 */
function extractCitationIndices(sentence: string): number[] {
  const indices: number[] = [];
  const regex = /\[+(\d+)\]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sentence)) !== null) {
    if (match[1] != null) {
      indices.push(parseInt(match[1], 10));
    }
  }
  return [...new Set(indices)];
}

/**
 * Extract all numbers from a string.
 * Matches integers, decimals, percentages, currency amounts, etc.
 */
function extractNumbers(text: string): string[] {
  const regex = /(?<!\[)\b\d[\d,]*\.?\d*%?\b/g;
  const matches = text.match(regex);
  if (!matches) return [];
  // Normalize: remove commas for comparison
  return matches.map((m) => m.replace(/,/g, ""));
}

/**
 * Check if a sentence is a "factual" claim that needs citation.
 * Non-factual: greetings, meta-statements about not finding info, questions.
 */
function isFact(sentence: string): boolean {
  const trimmed = sentence.trim();
  // Skip answer_state tags
  if (/<answer_state>/.test(trimmed)) return false;
  // Skip meta-statements about inability to find
  if (/I couldn['']t find|not covered|not available|no information/i.test(trimmed)) return false;
  // Skip questions
  if (trimmed.endsWith("?")) return false;
  // Skip very short non-content
  if (trimmed.length < 10) return false;
  // Skip pure formatting / headings
  if (/^#{1,6}\s/.test(trimmed)) return false;
  // Skip note about AI instructions
  if (/instructions aimed at AI/i.test(trimmed)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Verify citations in an answer.
 *
 * @param answer          - The raw answer text from the model
 * @param citations       - Array of citations with their source text
 * @param activeVersionIds - Set of currently active version IDs
 */
export function verifyCitations(
  answer: string,
  citations: Citation[],
  activeVersionIds: Set<string>,
): VerificationResult {
  // Build a lookup from citation index to citation
  const citationMap = new Map<number, Citation>();
  for (const c of citations) {
    citationMap.set(c.index, c);
  }

  // Strip the answer_state tag for processing, but remember it
  const answerStateMatch = /<answer_state>(answered|partial|not_found)<\/answer_state>/.exec(answer);
  const cleanedAnswer = answer.replace(/<answer_state>.*?<\/answer_state>/g, "").trim();

  const sentences = splitSentences(cleanedAnswer);
  const keptSentences: string[] = [];
  const removals: Array<{ sentence: string; reason: string }> = [];
  const usedIndices = new Set<number>();

  for (const sentence of sentences) {
    const citedIndices = extractCitationIndices(sentence);

    // --- Check 1: Factual sentence must have at least one citation ---
    if (isFact(sentence) && citedIndices.length === 0) {
      removals.push({ sentence, reason: "no_citation" });
      continue;
    }

    // --- Check 2: Every cited version must be active ---
    let hasInactiveVersion = false;
    for (const idx of citedIndices) {
      const citation = citationMap.get(idx);
      if (citation && !activeVersionIds.has(citation.versionId)) {
        hasInactiveVersion = true;
        break;
      }
    }
    if (hasInactiveVersion) {
      removals.push({ sentence, reason: "inactive_version" });
      continue;
    }

    // --- Check 3: Every number in the sentence appears in cited text ---
    const numbersInSentence = extractNumbers(sentence);
    if (numbersInSentence.length > 0 && citedIndices.length > 0) {
      // Collect all cited text for this sentence
      const allCitedText = citedIndices
        .map((idx) => citationMap.get(idx)?.citedText ?? "")
        .join(" ");
      const numbersInCited = new Set(extractNumbers(allCitedText));

      const hasUnsupportedNumber = numbersInSentence.some(
        (n) => !numbersInCited.has(n),
      );
      if (hasUnsupportedNumber) {
        removals.push({ sentence, reason: "number_not_in_source" });
        continue;
      }
    }

    // Sentence passes all checks
    keptSentences.push(sentence);
    for (const idx of citedIndices) {
      usedIndices.add(idx);
    }
  }

  // --- Determine final state ---
  let state: AnswerState;
  if (keptSentences.length === 0) {
    state = "not_found";
  } else if (removals.length > 0) {
    state = "partial";
  } else {
    // Preserve original state if nothing was removed
    state =
      answerStateMatch?.[1] === "answered" ||
      answerStateMatch?.[1] === "partial" ||
      answerStateMatch?.[1] === "not_found"
        ? answerStateMatch[1]
        : "answered";
  }

  const finalAnswer =
    keptSentences.length > 0 ? keptSentences.join(" ") : "";

  return {
    answer: finalAnswer,
    state,
    usedCitationIndices: [...usedIndices].sort((a, b) => a - b),
    removals,
  };
}
