import { Router } from "express";
import { z } from "zod";
import { requireUser } from "../middleware/require-user.js";
import { logger } from "../logger.js";
import {
  db,
  conversations,
  messages,
  citations,
  withUserTx,
  searchChunks,
} from "@docchat/db";
import { generate, embed, rerank } from "@docchat/llm";
import { ANSWER_V1, REWRITE_QUERY_V1 } from "@docchat/prompts";
import { eq, desc, asc } from "drizzle-orm";

export const conversationsRouter: ReturnType<typeof Router> = Router();

// List conversations
conversationsRouter.get("/", requireUser, async (req, res) => {
  try {
    const rows = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select({
          id: conversations.id,
          title: conversations.title,
          scope: conversations.scope,
          createdAt: conversations.createdAt,
        })
        .from(conversations)
        .orderBy(desc(conversations.createdAt));
    });
    res.json(rows);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to list conversations");
    res.status(500).json({ error: "Failed to list conversations" });
  }
});

const createConvSchema = z.object({
  title: z.string().max(200).optional(),
  scope: z.array(z.string().uuid()).optional(),
});

// Create a conversation
conversationsRouter.post("/", requireUser, async (req, res) => {
  const parsed = createConvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const [conv] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .insert(conversations)
        .values({
          ownerId: req.userId!,
          title: parsed.data.title ?? null,
          scope: parsed.data.scope ?? null,
        })
        .returning();
    });
    res.status(201).json(conv);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to create conversation");
    res.status(500).json({ error: "Failed to create conversation" });
  }
});

// Get conversation with messages
conversationsRouter.get("/:id", requireUser, async (req, res) => {
  try {
    const [conv] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(conversations)
        .where(eq(conversations.id, String(req.params.id)));
    });
    if (!conv) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(conv);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to get conversation");
    res.status(500).json({ error: "Failed to get conversation" });
  }
});

// Get messages for a conversation
conversationsRouter.get("/:id/messages", requireUser, async (req, res) => {
  try {
    // Verify conversation belongs to user
    const [conv] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select({ id: conversations.id })
        .from(conversations)
        .where(eq(conversations.id, String(req.params.id)));
    });
    if (!conv) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const msgs = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(messages)
        .where(eq(messages.conversationId, String(req.params.id)))
        .orderBy(asc(messages.createdAt));
    });

    // Fetch citations for assistant messages
    const msgsWithCitations = await Promise.all(
      msgs.map(async (msg) => {
        if (msg.role !== "assistant") return { ...msg, citations: [] };
        const cites = await withUserTx(db, req.userId!, async (tx) => {
          return tx
            .select()
            .from(citations)
            .where(eq(citations.messageId, msg.id));
        });
        return { ...msg, citations: cites };
      }),
    );

    res.json(msgsWithCitations);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to get messages");
    res.status(500).json({ error: "Failed to get messages" });
  }
});

const askSchema = z.object({
  content: z.string().min(1).max(2000),
});

/** Rewrite user query for retrieval. Falls back to raw query on error. */
async function rewriteQuery(
  question: string,
  recentMessages: Array<{ role: string; content: string }>,
  userId: string,
): Promise<{ query: string; needsRetrieval: boolean }> {
  try {
    const context = recentMessages
      .slice(-6)
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    const result = await generate(
      "rewrite_query",
      {
        system: REWRITE_QUERY_V1,
        messages: [
          {
            role: "user",
            content: `Conversation:\n${context}\n\nLatest message: ${question}`,
          },
        ],
        maxTokens: 200,
        temperature: 0,
      },
      { userId },
    );

    const parsed = JSON.parse(result.text);
    return {
      query: parsed.query ?? question,
      needsRetrieval: parsed.needs_retrieval !== false,
    };
  } catch {
    return { query: question, needsRetrieval: true };
  }
}

/** Generate answer from retrieved chunks using LLM. Falls back to placeholder. */
async function generateAnswer(
  question: string,
  chunks: Array<{ content: string; pageStart: number; documentId: string; versionId: string; id: string }>,
  userId: string,
): Promise<{
  content: string;
  answerState: "answered" | "partial" | "not_found";
  model: string;
  citationData: Array<{ documentId: string; versionId: string; chunkId: string; page: number; quote: string }>;
}> {
  if (chunks.length === 0) {
    return {
      content:
        "I couldn't find this in your documents. Please upload some documents first, and I'll be able to answer questions about them.",
      answerState: "not_found",
      model: "none",
      citationData: [],
    };
  }

  try {
    // Build search result blocks for the prompt
    const searchResults = chunks
      .map(
        (c, i) =>
          `[Source ${i + 1}, page ${c.pageStart}]\n${c.content}`,
      )
      .join("\n\n---\n\n");

    const result = await generate(
      "answer",
      {
        system: ANSWER_V1,
        messages: [
          {
            role: "user",
            content: `Search results:\n\n${searchResults}\n\nQuestion: ${question}`,
          },
        ],
        maxTokens: 2048,
        temperature: 0,
      },
      { userId },
    );

    // Parse answer state from response
    let answerState: "answered" | "partial" | "not_found" = "answered";
    const stateMatch =
      /<answer_state>(answered|partial|not_found)<\/answer_state>/.exec(
        result.text,
      );
    if (stateMatch?.[1] === "partial" || stateMatch?.[1] === "not_found") {
      answerState = stateMatch[1];
    }

    // Strip the answer_state tag from the visible content
    const content = result.text
      .replace(/<answer_state>.*<\/answer_state>/, "")
      .trim();

    // Build citations from the chunks that were used
    const citationData = chunks.map((c) => ({
      documentId: c.documentId,
      versionId: c.versionId,
      chunkId: c.id,
      page: c.pageStart,
      quote: c.content.slice(0, 300),
    }));

    return {
      content,
      answerState,
      model: "claude-sonnet-4-20250514",
      citationData,
    };
  } catch (err) {
    logger.warn({ err }, "LLM generation failed, using fallback");
    // Fallback: show the retrieved passages directly
    const content = chunks
      .map(
        (c, i) =>
          `**Source ${i + 1}** (page ${c.pageStart}):\n${c.content.slice(0, 200)}...`,
      )
      .join("\n\n");

    return {
      content:
        "I found some relevant passages but couldn't generate a full answer (LLM unavailable):\n\n" +
        content,
      answerState: "partial",
      model: "fallback",
      citationData: chunks.map((c) => ({
        documentId: c.documentId,
        versionId: c.versionId,
        chunkId: c.id,
        page: c.pageStart,
        quote: c.content.slice(0, 300),
      })),
    };
  }
}

// Send a message (ask a question)
conversationsRouter.post("/:id/messages", requireUser, async (req, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    // Verify conversation
    const [conv] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(conversations)
        .where(eq(conversations.id, String(req.params.id)));
    });
    if (!conv) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    // Save user message
    const [userMsg] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .insert(messages)
        .values({
          conversationId: conv.id,
          ownerId: req.userId!,
          role: "user",
          content: parsed.data.content,
        })
        .returning();
    });

    // Get recent messages for context
    const recentMsgs = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select({ role: messages.role, content: messages.content })
        .from(messages)
        .where(eq(messages.conversationId, conv.id))
        .orderBy(desc(messages.createdAt))
        .limit(6);
    });

    // RAG pipeline
    // 1. Rewrite query
    const { query, needsRetrieval } = await rewriteQuery(
      parsed.data.content,
      recentMsgs.reverse(),
      req.userId!,
    );

    let answerContent: string;
    let answerState: "answered" | "partial" | "not_found" = "not_found";
    let model = "placeholder";
    let citationData: Array<{
      documentId: string;
      versionId: string;
      chunkId: string;
      page: number;
      quote: string;
    }> = [];

    if (!needsRetrieval) {
      // No retrieval needed (greeting, etc.)
      answerContent =
        "I can help you find information in your documents. Just ask a question!";
      answerState = "answered";
      model = "none";
    } else {
      // 2. Embed query
      let queryEmbedding: number[] = [];
      try {
        const embeddings = await embed("query", [query], {
          userId: req.userId!,
        });
        queryEmbedding = embeddings[0] ?? [];
      } catch {
        // Continue without vector search
      }

      // 3. Hybrid search
      let retrievedChunks: Array<{
        id: string;
        versionId: string;
        documentId: string;
        pageStart: number;
        content: string;
        score: number;
      }> = [];

      if (queryEmbedding.length > 0) {
        try {
          retrievedChunks = await searchChunks(req.userId!, {
            embedding: queryEmbedding,
            queryText: query,
            scope: conv.scope ?? undefined,
            limit: 40,
          });
        } catch (err) {
          logger.warn({ err }, "Search failed");
        }
      }

      // 4. Rerank (take top 8)
      if (retrievedChunks.length > 8) {
        try {
          const reranked = await rerank(
            query,
            retrievedChunks.map((c) => c.content),
            { userId: req.userId! },
          );
          const topIndices = reranked
            .sort((a, b) => b.relevanceScore - a.relevanceScore)
            .slice(0, 8)
            .map((r) => r.index);
          retrievedChunks = topIndices.map((i) => retrievedChunks[i]!);
        } catch {
          retrievedChunks = retrievedChunks.slice(0, 8);
        }
      }

      // 5. Generate answer
      const result = await generateAnswer(
        query,
        retrievedChunks,
        req.userId!,
      );
      answerContent = result.content;
      answerState = result.answerState;
      model = result.model;
      citationData = result.citationData;
    }

    // Save assistant message
    const assistantRows = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .insert(messages)
        .values({
          conversationId: conv.id,
          ownerId: req.userId!,
          role: "assistant",
          content: answerContent,
          answerState,
          promptVersion: "answer.v1",
          model,
        })
        .returning();
    });
    const assistantMsg = assistantRows[0]!;

    // Save citations
    if (citationData.length > 0) {
      await withUserTx(db, req.userId!, async (tx) => {
        return tx.insert(citations).values(
          citationData.map((c) => ({
            messageId: assistantMsg.id,
            ownerId: req.userId!,
            documentId: c.documentId,
            versionId: c.versionId,
            chunkId: c.chunkId,
            page: c.page,
            quote: c.quote,
          })),
        );
      });
    }

    // Update conversation title from first question if not set
    if (!conv.title) {
      const title =
        parsed.data.content.length > 60
          ? parsed.data.content.slice(0, 57) + "..."
          : parsed.data.content;
      await withUserTx(db, req.userId!, async (tx) => {
        return tx
          .update(conversations)
          .set({ title })
          .where(eq(conversations.id, conv.id));
      });
    }

    // Fetch saved citations for the response
    const savedCitations = await withUserTx(
      db,
      req.userId!,
      async (tx) => {
        return tx
          .select()
          .from(citations)
          .where(eq(citations.messageId, assistantMsg.id));
      },
    );

    res.status(201).json({
      userMessage: userMsg,
      assistantMessage: { ...assistantMsg, citations: savedCitations },
    });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to send message");
    res.status(500).json({ error: "Failed to send message" });
  }
});

// Delete a conversation
conversationsRouter.delete("/:id", requireUser, async (req, res) => {
  try {
    const [deleted] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .delete(conversations)
        .where(eq(conversations.id, String(req.params.id)))
        .returning({ id: conversations.id });
    });
    if (!deleted) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to delete conversation");
    res.status(500).json({ error: "Failed to delete conversation" });
  }
});
