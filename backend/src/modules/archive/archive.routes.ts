import { Router } from "express";
import { archiveLimiter } from "../../middleware/rateLimit";
import { requireArchiveToken } from "../../middleware/requireToken";
import { asyncHandler } from "../../utils/asyncHandler";
import * as service from "./archive.service";

export const archiveRouter = Router();

archiveRouter.post(
  "/archive-old-orders",
  archiveLimiter,
  requireArchiveToken,
  asyncHandler(async (_req, res) => {
    res.json(await service.archiveOldOrders());
  })
);
