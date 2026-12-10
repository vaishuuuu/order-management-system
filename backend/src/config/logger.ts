import pino from "pino";
import { env } from "./env";

// JSON logs in production (easy for log tools to search). Readable logs in development.
// Auth headers never reach the logs.
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: ["req.headers.authorization", "req.headers.cookie"],
  ...(env.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
});
