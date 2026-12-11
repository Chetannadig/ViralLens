import type { Task } from "./types.js";

const MODEL_TABLE: Record<Task, string> = {
  answer: "gemini-3.5-flash-lite",
  transcribe_pages: "gemini-3.5-flash-lite",
  contextualize_chunk: "gemini-3.5-flash-lite",
  summarize_document: "gemini-3.5-flash-lite",
  screen_ai_instructions: "gemini-3.5-flash-lite",
  rewrite_query: "gemini-3.5-flash-lite",
  judge_eval: "gemini-3.5-flash-lite",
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
