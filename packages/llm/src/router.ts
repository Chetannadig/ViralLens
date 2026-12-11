import type { Task } from "./types.js";

const MODEL_TABLE: Record<Task, string> = {
  answer: "claude-sonnet-4-5-20250514",
  transcribe_pages: "claude-haiku-4-5-20251001",
  contextualize_chunk: "claude-haiku-4-5-20251001",
  summarize_document: "claude-haiku-4-5-20251001",
  screen_ai_instructions: "claude-haiku-4-5-20251001",
  rewrite_query: "claude-haiku-4-5-20251001",
  judge_eval: "claude-opus-4-5-20250918",
};

const TIMEOUT_TABLE: Record<Task, number> = {
  answer: 30_000,
  transcribe_pages: 60_000,
  contextualize_chunk: 30_000,
  summarize_document: 30_000,
  screen_ai_instructions: 15_000,
  rewrite_query: 8_000,
  judge_eval: 120_000,
};

export function getModelForTask(task: Task): string {
  return MODEL_TABLE[task];
}

export function getTimeoutForTask(task: Task): number {
  return TIMEOUT_TABLE[task];
}
