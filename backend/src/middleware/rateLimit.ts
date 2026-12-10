import rateLimit from "express-rate-limit";
import { env } from "../config/env";

const base = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
};

// General API limit, per client IP.
export const apiLimiter = rateLimit({ ...base, windowMs: 60_000, limit: env.RATE_LIMIT_PER_MIN });

// The archive job is heavy and destructive, so it gets a much tighter limit.
export const archiveLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 5 });
