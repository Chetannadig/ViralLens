/**
 * Combined entry point: starts both the API server and the pg-boss worker
 * in a single process. Used in production (Render free tier = 1 service).
 *
 * Uses dynamic import for the worker module to avoid rootDir issues
 * since api and worker are separate apps in the monorepo.
 */
import { app } from "./app.js";
import { logger } from "./logger.js";
import { PgBoss } from "pg-boss";

const PORT = parseInt(process.env.PORT ?? "4000", 10);

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://docchat_app:docchat_app_local@localhost:5432/docchat";

// --- Start API ---
app.listen(PORT, () => {
  logger.info({ port: PORT }, "API server listening");
});

// --- Start Worker (pg-boss) ---
const boss = new PgBoss(DATABASE_URL);
boss.on("error", (err: Error) => logger.error(err, "pg-boss error"));

async function startWorker() {
  // Dynamic import with computed path to avoid cross-app rootDir issues
  const workerPath = ["../../worker", "src", "ingest.js"].join("/");
  const { handleIngestVersion } = (await import(workerPath)) as {
    handleIngestVersion: (data: { versionId: string; documentId: string; userId: string }) => Promise<void>;
  };

  await boss.start();
  logger.info("pg-boss started (embedded)");

  await boss.createQueue("ingest-version");
  await boss.createQueue("purge-storage");

  await boss.work("ingest-version", { batchSize: 1 }, async (jobs) => {
    const job = jobs[0];
    if (!job) return;
    logger.info({ jobId: job.id }, "ingest-version: starting");
    await handleIngestVersion(
      job.data as { versionId: string; documentId: string; userId: string },
    );
    logger.info({ jobId: job.id }, "ingest-version: completed");
  });

  await boss.work("purge-storage", { batchSize: 1 }, async (jobs) => {
    const job = jobs[0];
    if (!job) return;
    logger.info({ jobId: job.id }, "purge-storage: placeholder");
    try {
      const { unlink } = await import("node:fs/promises");
      const data = job.data as { storageKey: string };
      await unlink(data.storageKey).catch(() => {});
    } catch {
      // ignore
    }
  });

  logger.info("Workers registered (embedded)");
}

startWorker().catch((err) => {
  logger.error(err, "Embedded worker failed to start — API continues without it");
});

// Graceful shutdown
async function shutdown() {
  logger.info("Shutting down...");
  await boss.stop({ graceful: true, timeout: 10_000 }).catch(() => {});
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
