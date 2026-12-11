export const SUMMARIZE_DOCUMENT_V1 = `From the document outline and opening sections below, return JSON only:
{"summary": string (at most 80 words, what the document is and who it is for),
 "topics": string[5],
 "suggested_questions": string[4] (each answerable from this document, each under 12 words)}`;
