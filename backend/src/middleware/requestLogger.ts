import { randomUUID } from "crypto";
import pinoHttp from "pino-http";
import { logger } from "../config/logger";

// One log line per request, with a request id that is also returned in the x-request-id header.
export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = (req.headers["x-request-id"] as string) || randomUUID();
    res.setHeader("x-request-id", id);
    return id;
  },
  autoLogging: { ignore: (req) => req.url === "/health" || req.url === "/ready" },
});
