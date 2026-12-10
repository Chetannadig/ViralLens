import { z } from "zod/v4";

export const versionStatusSchema = z.enum([
  "uploaded",
  "parsing",
  "indexing",
  "ready",
  "failed",
  "superseded",
]);
export type VersionStatus = z.infer<typeof versionStatusSchema>;

export const answerStateSchema = z.enum([
  "answered",
  "partial",
  "not_found",
]);
export type AnswerState = z.infer<typeof answerStateSchema>;

export const chunkKindSchema = z.enum(["text", "table"]);
export type ChunkKind = z.infer<typeof chunkKindSchema>;

export const messageRoleSchema = z.enum(["user", "assistant"]);
export type MessageRole = z.infer<typeof messageRoleSchema>;
