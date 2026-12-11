export const REWRITE_QUERY_V1 = `Rewrite the user's latest message as one standalone search query over their documents, using the conversation for context.
Keep names, numbers, clause references and quoted phrases exactly as written.
If the message needs no document lookup (greetings, thanks, questions about how this app works), set needs_retrieval to false.
If the user asks for a summary, overview, or main points of an entire document or all documents, set is_summary to true.
Return JSON only: {"query": string, "needs_retrieval": boolean, "is_summary": boolean}`;
