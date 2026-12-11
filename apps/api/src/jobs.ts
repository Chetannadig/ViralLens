import { PgBoss } from "pg-boss";
import { logger } from "./logger.js";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://docchat_app:docchat_app_local@localhost:5432/docchat";

let boss: PgBoss | null = null;

export async function getJobQueue(): Promise<PgBoss> {
  if (boss) return boss;
  boss = new PgBoss(DATABASE_URL);
  boss.on("error", (err: Error) => logger.error(err, "pg-boss error"));
  await boss.start();
  logger.info("pg-boss started (API sender)");
  return boss;
}

export async function enqueueIngestVersion(data: {
  versionId: string;
  documentId: string;
  userId: string;
}) {
  const queue = await getJobQueue();
  const jobId = await queue.send("ingest-version", data);
  logger.info({ jobId, versionId: data.versionId }, "Enqueued ingest-version job");
  return jobId;
}

export async function enqueuePurgeStorage(data: {
  storageKey: string;
  userId: string;
}) {
  const queue = await getJobQueue();
  const jobId = await queue.send("purge-storage", data);
  logger.info({ jobId }, "Enqueued purge-storage job");
  return jobId;
}
