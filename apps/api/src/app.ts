import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { auth, toNodeHandler } from "@docchat/auth";
import { requireUser } from "./middleware/require-user.js";
import { logger } from "./logger.js";
import { documentsRouter } from "./routes/documents.js";
import { conversationsRouter } from "./routes/conversations.js";

export const app: ReturnType<typeof express> = express();

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",");
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

// Better Auth handler MUST be mounted before express.json()
// so it can read the raw body for certain auth operations.
app.all("/api/auth/*splat", toNodeHandler(auth));

// Rate limiting
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later" },
  }),
);

// Stricter rate limit for chat messages (LLM calls are expensive)
app.use(
  "/api/conversations",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many messages, please slow down" },
  }),
);

// JSON body parsing for all other routes
app.use(express.json());

// Health check (no auth required)
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Protected: get current user
app.get("/api/me", requireUser, (req, res) => {
  res.json({ userId: req.userId, email: req.userEmail });
});

// Document management
app.use("/api/documents", documentsRouter);

// Conversations and chat
app.use("/api/conversations", conversationsRouter);

// Request logging (content-free: IDs, timings, no body text)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    logger.info({
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms: Date.now() - start,
    });
  });
  next();
});
