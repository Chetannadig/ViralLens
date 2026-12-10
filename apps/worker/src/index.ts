import { PgBoss } from "pg-boss";
import pino from "pino";

const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: ["content", "text", "question", "answer"],
    censor: "[REDACTED]",
  },
});

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://docchat_app:docchat_app_local@localhost:5432/docchat";

const boss = new PgBoss(DATABASE_URL);

boss.on("error", (err: Error) => logger.error(err, "pg-boss error"));

async function start() {
  await boss.start();
  logger.info("pg-boss started");

  await boss.work("ingest-version", { batchSize: 1 }, async (jobs) => {
    const job = jobs[0];
    if (!job) return;
    logger.info({ jobId: job.id }, "ingest-version: placeholder");
    // Real implementation in P2
  });

  await boss.work("purge-storage", { batchSize: 1 }, async (jobs) => {
    const job = jobs[0];
    if (!job) return;
    logger.info({ jobId: job.id }, "purge-storage: placeholder");
    // Real implementation in P4
  });

  logger.info("Workers registered");
}

// Graceful shutdown
async function shutdown() {
  logger.info("Shutting down worker…");
  await boss.stop({ graceful: true, timeout: 10_000 });
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

start().catch((err) => {
  logger.fatal(err, "Worker failed to start");
  process.exit(1);
});
