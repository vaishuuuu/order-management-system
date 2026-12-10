import { Router } from "express";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/asyncHandler";
import * as c from "./orders.controller";
import { createOrderBody, idParams, listOrdersQuery, updateStatusBody } from "./orders.schema";

export const ordersRouter = Router();

ordersRouter.post("/", validate({ body: createOrderBody }), asyncHandler(c.create));
ordersRouter.get("/", validate({ query: listOrdersQuery }), asyncHandler(c.list));
ordersRouter.get("/:id", validate({ params: idParams }), asyncHandler(c.getById));
ordersRouter.patch(
  "/:id/status",
  validate({ params: idParams, body: updateStatusBody }),
  asyncHandler(c.patchStatus)
);
