import "dotenv/config";
import { z } from "zod";

// Every setting is validated once at startup. A bad config stops the app immediately,
// instead of failing later at the first request.
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    DATABASE_SSL: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
    DB_POOL_MAX: z.coerce.number().int().positive().default(10),
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(300),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    REDIS_URL: z.string().min(1).optional(),
    ARCHIVE_TOKEN: z.string().min(16, "must be at least 16 characters").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === "production" && !v.ARCHIVE_TOKEN) {
      ctx.addIssue({ code: "custom", path: ["ARCHIVE_TOKEN"], message: "is required in production" });
    }
  });

export const env = schema.parse(process.env);

export const corsOrigins = env.CORS_ORIGIN.split(",")
  .map((s) => s.trim())
  .filter(Boolean);
