import cors from "cors";
import express from "express";
import helmet from "helmet";
import { corsOrigins, env } from "./config/env";
import { pool } from "./db/pool";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { apiLimiter } from "./middleware/rateLimit";
import { requestLogger } from "./middleware/requestLogger";
import { analyticsRouter } from "./modules/analytics/analytics.routes";
import { archiveRouter } from "./modules/archive/archive.routes";
import { itemsRouter } from "./modules/items/items.routes";
import { ordersRouter } from "./modules/orders/orders.routes";

export const app = express();

// Behind a reverse proxy (Render, Railway, nginx) this makes req.ip the real client IP,
// which the rate limiter needs.
app.set("trust proxy", env.TRUST_PROXY);

app.use(requestLogger);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } })); // security headers
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: "100kb" }));

// Liveness: is the process up? Readiness: can it reach the database?
// Orchestrators use these to restart or to stop sending traffic.
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

app.use(apiLimiter);
app.use("/items", itemsRouter);
app.use("/orders", ordersRouter);
app.use(archiveRouter);
app.use("/analytics", analyticsRouter);

app.use(notFound);
app.use(errorHandler);
