import { createAdapter } from "@socket.io/redis-adapter";
import { Server as HttpServer } from "http";
import { createClient } from "redis";
import { Server } from "socket.io";
import { z } from "zod";
import { corsOrigins, env } from "../config/env";
import { logger } from "../config/logger";

// Room naming: one room per store, plus one room for "all stores".
export const ROOM_ALL = "orders:all";
export const storeRoom = (storeId: string) => `store:${storeId}`;

// A client sends {} to watch every store, or {store_id} to watch one.
const subscribePayload = z.object({ store_id: z.string().trim().min(1).max(50).optional() });

let io: Server | null = null;
let redisClients: ReturnType<typeof createClient>[] = [];
export const getIO = () => io;

function leaveOrderRooms(socket: { id: string; rooms: Set<string>; leave: (r: string) => unknown }) {
  // Copy first: leaving while iterating socket.rooms would mutate the set.
  for (const room of [...socket.rooms]) if (room !== socket.id) socket.leave(room);
}

export async function initSocket(server: HttpServer) {
  io = new Server(server, {
    cors: { origin: corsOrigins },
    maxHttpBufferSize: 10_000, // our messages are tiny; reject anything large
  });

  // With several backend instances, Redis relays each event to clients on every instance.
  if (env.REDIS_URL) {
    const pub = createClient({ url: env.REDIS_URL });
    const sub = pub.duplicate();
    for (const c of [pub, sub]) c.on("error", (err) => logger.error({ err }, "Redis error"));
    await Promise.all([pub.connect(), sub.connect()]);
    io.adapter(createAdapter(pub, sub));
    redisClients = [pub, sub];
    logger.info("Socket.IO is using the Redis adapter");
  }

  io.on("connection", (socket) => {
    socket.on("subscribe", (payload: unknown, ack?: (res: { ok: boolean }) => void) => {
      const parsed = subscribePayload.safeParse(payload ?? {});
      if (!parsed.success) return typeof ack === "function" && ack({ ok: false });

      // A socket watches exactly one scope at a time.
      leaveOrderRooms(socket);
      socket.join(parsed.data.store_id ? storeRoom(parsed.data.store_id) : ROOM_ALL);
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("unsubscribe", () => leaveOrderRooms(socket));
  });

  return io;
}

// Disconnects all clients (this also closes the HTTP server), then closes Redis.
export async function closeRealtime() {
  if (io) await new Promise<void>((resolve) => io!.close(() => resolve()));
  await Promise.all(redisClients.map((c) => c.quit().catch(() => undefined)));
}
