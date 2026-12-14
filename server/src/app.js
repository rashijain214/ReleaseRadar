import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { config } from "./config/env.js";
import authRoutes from "./routes/authRoutes.js";
import githubRoutes from "./routes/githubRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import { githubWebhook } from "./controllers/webhookController.js";
import WebhookEvent from "./models/WebhookEvent.js";
import { requireAuth } from "./middleware/auth.js";
import { asyncHandler } from "./middleware/asyncHandler.js";
import { databaseReady } from "./middleware/databaseReady.js";

const app = express();
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again later." }
});

app.use(helmet());
app.use(cors({
  origin: config.clientUrl,
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-GitHub-Event", "X-Hub-Signature-256"]
}));

app.get("/healthz", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/readyz", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  return res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready" });
});
app.get("/api/health", (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  return res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "healthy" : "degraded",
    database: databaseReady ? "connected" : "unavailable"
  });
});
app.get("/", (_req, res) => res.status(200).json({
  name: "ReleaseRadar API",
  status: "running",
  endpoints: {
    health: "/healthz",
    readiness: "/readyz",
    auth: "/api/auth",
    github: "/api/github",
    notifications: "/api/notifications"
  }
}));

app.use("/api", apiLimiter);

app.post("/api/webhooks/github", express.raw({ type: "application/json", limit: "1mb" }), databaseReady, (req, res, next) => {
  Promise.resolve(githubWebhook(req, res)).catch(next);
});
app.use(express.json({ limit: "100kb" }));
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api", databaseReady);
app.get("/api/webhooks/events", requireAuth, asyncHandler(async (req, res) => {
  const events = await WebhookEvent.find({ userId: req.user.id })
    .populate("repositoryId", "fullName htmlUrl")
    .sort({ receivedAt: -1 })
    .limit(100)
    .lean();
  return res.json({ events });
}));
app.use("/api/github", githubRoutes);
app.use("/api/notifications", notificationRoutes);

app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error("Unhandled API error:", error.message);
  if (res.headersSent) return;
  return res.status(500).json({ error: "An unexpected server error occurred." });
});

export default app;
