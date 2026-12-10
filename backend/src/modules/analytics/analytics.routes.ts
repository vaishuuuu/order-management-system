import { Router } from "express";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/asyncHandler";
import { ordersPerDayQuery, revenueQuery, topItemsQuery } from "./analytics.schema";
import * as service from "./analytics.service";

export const analyticsRouter = Router();

analyticsRouter.get(
  "/orders-per-day",
  validate({ query: ordersPerDayQuery }),
  asyncHandler(async (req, res) => res.json(await service.ordersPerDay(req.query as any)))
);

analyticsRouter.get(
  "/revenue-per-store",
  validate({ query: revenueQuery }),
  asyncHandler(async (req, res) => res.json(await service.revenuePerStore(req.query as any)))
);

analyticsRouter.get(
  "/top-items",
  validate({ query: topItemsQuery }),
  asyncHandler(async (req, res) => res.json(await service.topItems(req.query as any)))
);
