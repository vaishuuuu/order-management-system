import { Request, Response } from "express";
import * as service from "./orders.service";

export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createOrder(req.body));
}

export async function list(req: Request, res: Response) {
  res.json(await service.listOrders(req.query as any));
}

export async function getById(req: Request, res: Response) {
  res.json(await service.getOrder(req.params.id));
}

export async function patchStatus(req: Request, res: Response) {
  res.json(await service.updateStatus(req.params.id, req.body.status));
}
