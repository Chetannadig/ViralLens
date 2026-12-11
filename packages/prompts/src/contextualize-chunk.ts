export interface ContextualizeChunkInput {
  summary: string;
  sectionPath: string;
  sectionText: string;
  chunkText: string;
}

export function contextualizeChunkV1(input: ContextualizeChunkInput): string {
  return `<document_summary>${input.summary}</document_summary>
<section path="${input.sectionPath}">${input.sectionText}</section>

Here is a chunk from that section:
<chunk>${input.chunkText}</chunk>

Write one or two sentences that situate this chunk within the document: name the document, the section and the subject, so a search for this information finds it. Output only those sentences.`;
}
