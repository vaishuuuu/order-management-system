import { Router } from "express";
import { pool } from "../../db/pool";
import { asyncHandler } from "../../utils/asyncHandler";

export const itemsRouter = Router();

// Menu for the "Create order" form.
itemsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const { rows } = await pool.query("SELECT id, name, price::float AS price FROM items ORDER BY name");
    res.json(rows);
  })
);
