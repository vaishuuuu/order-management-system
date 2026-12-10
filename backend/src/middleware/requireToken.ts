import { timingSafeEqual } from "crypto";
import { RequestHandler } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

// Guards the archive endpoint. It is meant for a scheduled job, not for browsers:
//   curl -X POST -H "Authorization: Bearer <ARCHIVE_TOKEN>" https://api.example.com/archive-old-orders
// With no token configured (local development only) the check is skipped;
// env validation makes the token mandatory when NODE_ENV=production.
export const requireArchiveToken: RequestHandler = (req, _res, next) => {
  if (!env.ARCHIVE_TOKEN) return next();

  const header = req.headers.authorization ?? "";
  const given = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
  const expected = Buffer.from(env.ARCHIVE_TOKEN);

  // Constant-time comparison, so response timing leaks nothing about the token.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return next(new AppError(401, "Unauthorized"));
  }
  next();
};
