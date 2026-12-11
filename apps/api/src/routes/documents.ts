import { Router } from "express";
import { z } from "zod";
import multer from "multer";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { requireUser } from "../middleware/require-user.js";
import { logger } from "../logger.js";
import {
  db,
  documents,
  documentVersions,
  documentSummaries,
  chunks,
  withUserTx,
} from "@docchat/db";
import { eq, and, desc, sql } from "drizzle-orm";

// Local file storage (ephemeral on Render — production would use S3/R2)
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? join(process.cwd(), "uploads");
mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: 50 * 1024 * 1024 } });

export const documentsRouter: ReturnType<typeof Router> = Router();

// List user's documents
documentsRouter.get("/", requireUser, async (req, res) => {
  try {
    const rows = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select({
          id: documents.id,
          title: documents.title,
          activeVersionId: documents.activeVersionId,
          createdAt: documents.createdAt,
        })
        .from(documents)
        .orderBy(desc(documents.createdAt));
    });

    // Fetch active version (or latest version if active not yet set) for each document
    const result = await Promise.all(
      rows.map(async (doc) => {
        let ver;
        if (doc.activeVersionId) {
          [ver] = await withUserTx(db, req.userId!, async (tx) => {
            return tx
              .select({
                id: documentVersions.id,
                versionNo: documentVersions.versionNo,
                status: documentVersions.status,
                progress: documentVersions.progress,
                pageCount: documentVersions.pageCount,
                mimeType: documentVersions.mimeType,
                aiInstructionsFlag: documentVersions.aiInstructionsFlag,
                createdAt: documentVersions.createdAt,
              })
              .from(documentVersions)
              .where(eq(documentVersions.id, doc.activeVersionId!));
          });
        } else {
          // No active version yet — show the latest version (may be parsing/indexing)
          [ver] = await withUserTx(db, req.userId!, async (tx) => {
            return tx
              .select({
                id: documentVersions.id,
                versionNo: documentVersions.versionNo,
                status: documentVersions.status,
                progress: documentVersions.progress,
                pageCount: documentVersions.pageCount,
                mimeType: documentVersions.mimeType,
                aiInstructionsFlag: documentVersions.aiInstructionsFlag,
                createdAt: documentVersions.createdAt,
              })
              .from(documentVersions)
              .where(eq(documentVersions.documentId, doc.id))
              .orderBy(desc(documentVersions.createdAt))
              .limit(1);
          });
        }
        // Fetch summary if version is ready
        let summary = null;
        if (ver && ver.status === "ready") {
          const [sum] = await withUserTx(db, req.userId!, async (tx) => {
            return tx
              .select()
              .from(documentSummaries)
              .where(eq(documentSummaries.versionId, ver.id));
          });
          summary = sum ?? null;
        }
        return { ...doc, activeVersion: ver ?? null, summary };
      }),
    );

    res.json(result);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to list documents");
    res.status(500).json({ error: "Failed to list documents" });
  }
});

const createDocSchema = z.object({
  title: z.string().min(1).max(500),
});

// Create a new document
documentsRouter.post("/", requireUser, async (req, res) => {
  const parsed = createDocSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const [doc] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .insert(documents)
        .values({
          ownerId: req.userId!,
          title: parsed.data.title,
        })
        .returning();
    });
    res.status(201).json(doc);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to create document");
    res.status(500).json({ error: "Failed to create document" });
  }
});

// Get a single document
documentsRouter.get("/:id", requireUser, async (req, res) => {
  try {
    const [doc] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(documents)
        .where(eq(documents.id, String(req.params.id)));
    });
    if (!doc) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    // Get all versions
    const versions = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.documentId, doc.id))
        .orderBy(desc(documentVersions.versionNo));
    });

    // Get summary for active version
    let summary = null;
    if (doc.activeVersionId) {
      const [sum] = await withUserTx(db, req.userId!, async (tx) => {
        return tx
          .select()
          .from(documentSummaries)
          .where(eq(documentSummaries.versionId, doc.activeVersionId!));
      });
      summary = sum ?? null;
    }

    res.json({ ...doc, versions, summary });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to get document");
    res.status(500).json({ error: "Failed to get document" });
  }
});

const renameSchema = z.object({ title: z.string().min(1).max(500) });

// Rename a document
documentsRouter.patch("/:id", requireUser, async (req, res) => {
  const parsed = renameSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const [doc] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .update(documents)
        .set({ title: parsed.data.title })
        .where(eq(documents.id, String(req.params.id)))
        .returning();
    });
    if (!doc) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(doc);
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to rename document");
    res.status(500).json({ error: "Failed to rename document" });
  }
});

// Delete a document
documentsRouter.delete("/:id", requireUser, async (req, res) => {
  try {
    const [deleted] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .delete(documents)
        .where(eq(documents.id, String(req.params.id)))
        .returning({ id: documents.id });
    });
    if (!deleted) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    // TODO: enqueue purge-storage job
    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to delete document");
    res.status(500).json({ error: "Failed to delete document" });
  }
});

const uploadVersionSchema = z.object({
  mimeType: z.enum([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "text/markdown",
  ]),
  fileName: z.string().min(1),
});

// Create a new version (upload initiation)
documentsRouter.post("/:id/versions", requireUser, async (req, res) => {
  const parsed = uploadVersionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    // Get current max version number
    const [doc] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(documents)
        .where(eq(documents.id, String(req.params.id)));
    });
    if (!doc) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const existingVersions = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select({ versionNo: documentVersions.versionNo })
        .from(documentVersions)
        .where(eq(documentVersions.documentId, doc.id))
        .orderBy(desc(documentVersions.versionNo))
        .limit(1);
    });

    const nextVersionNo = (existingVersions[0]?.versionNo ?? 0) + 1;
    const storageKey = `users/${req.userId}/docs/${doc.id}/v${nextVersionNo}/${parsed.data.fileName}`;

    const [version] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .insert(documentVersions)
        .values({
          documentId: doc.id,
          ownerId: req.userId!,
          versionNo: nextVersionNo,
          storageKey,
          mimeType: parsed.data.mimeType,
          status: "uploaded",
        })
        .returning();
    });

    res.status(201).json({ version, storageKey });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to create version");
    res.status(500).json({ error: "Failed to create version" });
  }
});

// Upload a file for a version (local dev — production uses signed S3 URLs)
documentsRouter.post("/:id/versions/:versionId/upload", requireUser, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file provided" });
      return;
    }
    const [version] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.id, String(req.params.versionId)));
    });
    if (!version || version.documentId !== String(req.params.id)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    // Store the local path in storageKey for the worker to find
    await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .update(documentVersions)
        .set({ storageKey: req.file!.path })
        .where(eq(documentVersions.id, version.id));
    });
    logger.info({ versionId: version.id, size: req.file.size }, "File uploaded");
    res.json({ uploaded: true, versionId: version.id });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to upload file");
    res.status(500).json({ error: "Failed to upload file" });
  }
});

// Mark upload complete and start ingestion
documentsRouter.post("/:id/versions/:versionId/ingest", requireUser, async (req, res) => {
  try {
    const [version] = await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.id, String(req.params.versionId)));
    });
    if (!version || version.documentId !== String(req.params.id)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (version.status !== "uploaded") {
      res.status(409).json({ error: "Version already processing" });
      return;
    }

    // Update status to parsing and enqueue job
    await withUserTx(db, req.userId!, async (tx) => {
      return tx
        .update(documentVersions)
        .set({ status: "parsing", progress: "Starting..." })
        .where(eq(documentVersions.id, version.id));
    });

    // Enqueue ingest-version job
    const { enqueueIngestVersion } = await import("../jobs.js");
    await enqueueIngestVersion({
      versionId: version.id,
      documentId: version.documentId,
      userId: req.userId!,
    });

    res.json({ status: "ingestion_started", versionId: version.id });
  } catch (err) {
    logger.error({ err, userId: req.userId }, "Failed to start ingestion");
    res.status(500).json({ error: "Failed to start ingestion" });
  }
});
