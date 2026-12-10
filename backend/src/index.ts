import http from "http";
import { app } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { pool } from "./db/pool";
import { closeRealtime, initSocket } from "./realtime/socket";

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main() {
  // Express and Socket.IO share one http.Server, so one port serves both.
  const server = http.createServer(app);
  await initSocket(server);
  server.listen(env.PORT, () => logger.info({ port: env.PORT, env: env.NODE_ENV }, "API listening"));

  // Graceful shutdown: on a deploy or restart, finish what is in flight, then exit,
  // instead of dropping requests mid-way.
  let closing = false;
  async function shutdown(signal: string, code = 0) {
    if (closing) return;
    closing = true;
    logger.info({ signal }, "Shutting down");

    // Safety net: if something hangs, force the exit.
    setTimeout(() => {
      logger.error("Shutdown timed out, forcing exit");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    try {
      await closeRealtime(); // disconnect sockets (this also stops the HTTP server)
      await new Promise<void>((resolve) => server.close(() => resolve())); // no-op if already closed
      await pool.end(); // release database connections
      process.exit(code);
    } catch (err) {
      logger.error({ err }, "Error during shutdown");
      process.exit(1);
    }
  }

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("unhandledRejection", (err) => {
    logger.error({ err }, "Unhandled promise rejection");
    void shutdown("unhandledRejection", 1);
  });
}

main().catch((err) => {
  logger.error({ err }, "Failed to start");
  process.exit(1);
});
